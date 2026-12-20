const Task = require('../models/Task');
const User = require('../models/User');
const { embedText, buildEmbeddingText } = require('./embeddingService');
const { COLLECTIONS, search, toPointId } = require('./vectorStore');
const { getTeamIdString } = require('../constants/teams');
const {
  WEIGHTS,
  WORKLOAD_PENALTY_PER_TASK,
  MAX_WORKLOAD_PENALTY,
  EMPLOYEE_CANDIDATES,
  PAST_TASK_HITS,
  EXPERIENCE_DIVISOR,
  TOP_N,
  EXPERIENCE_STATUSES,
} = require('../config/matchingConfig');

const clamp01 = (value) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
};

const round4 = (value) => Math.round(value * 10000) / 10000;

const buildTeamFilter = (teamIdStr) => {
  return { key: 'team', match: { value: teamIdStr } };
};

const buildUniqueRequiredSkills = (requiredSkills) => {
  if (!Array.isArray(requiredSkills)) return [];
  const seen = new Set();
  const unique = [];
  for (const skill of requiredSkills) {
    if (typeof skill !== 'string') continue;
    const trimmed = skill.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    unique.push(trimmed);
  }
  return unique;
};

const buildReasons = ({ matchedSkills, skillSim, bestPastTaskTitle, activeTasks }) => {
  const reasons = [];

  if (matchedSkills.length > 0) {
    reasons.push(`Matches ${matchedSkills.join(', ')}`);
  } else if (skillSim > 0) {
    reasons.push(`Semantic skill match (${Math.round(skillSim * 100)}%)`);
  }

  if (bestPastTaskTitle) {
    reasons.push(`Worked on similar task: ${bestPastTaskTitle}`);
  }

  if (activeTasks === 0) {
    reasons.push('No active tasks');
  } else if (activeTasks === 1) {
    reasons.push('1 active task');
  } else {
    reasons.push(`${activeTasks} active tasks`);
  }

  return reasons;
};

/**
 * Generates and persists top-N ranked employee suggestions for a task.
 * @param {import('mongoose').Document} task
 * @returns {Promise<{ suggestions: Array<object>, skippedCount: number }>}
 */
const suggestEmployeesForTask = async (task) => {
  const taskTeamIdStr = getTeamIdString(task.team);
  const queryText = buildEmbeddingText(task) || task.title || task.filename || 'Task';

  let vector;
  try {
    vector = await embedText(queryText, 'RETRIEVAL_QUERY');
  } catch (err) {
    console.error(`Gemini embedText failed during suggest for task ${task._id}:`, err);
    const serviceErr = new Error(
      'Unable to compute task embedding right now. Please try again in a moment.'
    );
    serviceErr.statusCode = 503;
    throw serviceErr;
  }

  const teamFilterClause = buildTeamFilter(taskTeamIdStr);
  const employeeFilter = {
    must: [teamFilterClause, { key: 'role', match: { value: 'employee' } }],
  };

  let employeeHits = [];
  try {
    employeeHits = await search(COLLECTIONS.EMPLOYEES, vector, employeeFilter, EMPLOYEE_CANDIDATES);
  } catch (err) {
    console.error(`Qdrant employee search failed during suggest for task ${task._id}:`, err);
    const searchErr = new Error(
      'Vector search service is temporarily unavailable. Please try again in a moment.'
    );
    searchErr.statusCode = 503;
    throw searchErr;
  }

  const vectorSimByEmployeeId = new Map();
  for (const hit of employeeHits) {
    if (!hit || !hit.mongoId) continue;
    const id = String(hit.mongoId);
    const clamped = clamp01(hit.score);
    const prev = vectorSimByEmployeeId.get(id);
    if (prev === undefined || clamped > prev) {
      vectorSimByEmployeeId.set(id, clamped);
    }
  }

  // Load all employees in the task's team from MongoDB (never select password)
  const teamEmployees = await User.find({
    role: 'employee',
    team: task.team,
  }).select('_id name skills experienceLevel');

  let skippedCount = 0;
  const eligibleEmployees = [];

  for (const emp of teamEmployees) {
    const empId = String(emp._id);
    const empSkills = Array.isArray(emp.skills)
      ? emp.skills.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean)
      : [];
    const hasSkills = empSkills.length > 0;
    const hasVector = vectorSimByEmployeeId.has(empId);

    if (!hasSkills || !hasVector) {
      skippedCount++;
      continue;
    }

    eligibleEmployees.push({
      emp,
      empId,
      skills: empSkills,
      skillSim: vectorSimByEmployeeId.get(empId),
    });
  }

  if (eligibleEmployees.length === 0) {
    task.suggestions = [];
    task._skipVectorPayloadHook = true;
    await task.save();
    return { suggestions: [], skippedCount };
  }

  // Experience from past resolved tasks in the same team (excluding this task)
  const experienceByEmployeeId = new Map();
  try {
    const statusClause =
      EXPERIENCE_STATUSES.length === 1
        ? { key: 'status', match: { value: EXPERIENCE_STATUSES[0] } }
        : { key: 'status', match: { any: EXPERIENCE_STATUSES } };
    const pastTaskFilter = {
      must: [teamFilterClause, statusClause],
      must_not: [{ has_id: [toPointId(String(task._id))] }],
    };
    const pastTaskHits = await search(COLLECTIONS.TASKS, vector, pastTaskFilter, PAST_TASK_HITS);
    const hitMongoIds = Array.from(
      new Set(
        pastTaskHits
          .map((h) => (h && h.mongoId ? String(h.mongoId) : null))
          .filter((id) => id && id !== String(task._id))
      )
    );

    if (hitMongoIds.length > 0) {
      const pastTasks = await Task.find({
        _id: { $in: hitMongoIds },
        assignedTo: { $ne: null },
        status: { $in: EXPERIENCE_STATUSES },
      }).select('_id title filename assignedTo');

      const pastTaskById = new Map(pastTasks.map((t) => [String(t._id), t]));

      for (const hit of pastTaskHits) {
        if (!hit || !hit.mongoId) continue;
        const hitId = String(hit.mongoId);
        if (hitId === String(task._id)) continue;

        const pastTask = pastTaskById.get(hitId);
        if (!pastTask || !pastTask.assignedTo) continue;

        const assigneeId = String(pastTask.assignedTo);
        const hitScore = clamp01(hit.score);
        const title = pastTask.title || pastTask.filename || 'Untitled task';

        const existing = experienceByEmployeeId.get(assigneeId) || {
          scoreSum: 0,
          bestScore: -1,
          bestTitle: null,
        };
        existing.scoreSum += hitScore;
        if (hitScore > existing.bestScore) {
          existing.bestScore = hitScore;
          existing.bestTitle = title;
        }
        experienceByEmployeeId.set(assigneeId, existing);
      }
    }
  } catch (err) {
    console.error(`Past task search failed during suggest for task ${task._id}:`, err);
  }

  // Active workload counts from MongoDB (status !== 'resolved')
  const eligibleObjectIds = eligibleEmployees.map((e) => e.emp._id);
  const workloadCounts = await Task.aggregate([
    {
      $match: {
        assignedTo: { $in: eligibleObjectIds },
        status: { $ne: 'resolved' },
      },
    },
    {
      $group: {
        _id: '$assignedTo',
        count: { $sum: 1 },
      },
    },
  ]);
  const activeTasksByEmployeeId = new Map(
    workloadCounts.map((entry) => [String(entry._id), entry.count])
  );

  const uniqueRequiredSkills = buildUniqueRequiredSkills(task.requiredSkills);

  const scoredCandidates = eligibleEmployees.map(({ emp, empId, skills, skillSim }) => {
    const empSkillMap = new Map();
    for (const s of skills) {
      const lower = s.toLowerCase();
      if (!empSkillMap.has(lower)) {
        empSkillMap.set(lower, s);
      }
    }

    const matchedSkills = [];
    for (const reqSkill of uniqueRequiredSkills) {
      const lower = reqSkill.toLowerCase();
      if (empSkillMap.has(lower)) {
        matchedSkills.push(empSkillMap.get(lower));
      }
    }

    const overlap =
      uniqueRequiredSkills.length === 0 ? 0 : matchedSkills.length / uniqueRequiredSkills.length;

    const expEntry = experienceByEmployeeId.get(empId);
    const experience = expEntry ? Math.min(1, expEntry.scoreSum / EXPERIENCE_DIVISOR) : 0;

    const activeTasks = activeTasksByEmployeeId.get(empId) || 0;
    const workloadPenalty = Math.min(MAX_WORKLOAD_PENALTY, WORKLOAD_PENALTY_PER_TASK * activeTasks);

    const rawFinalScore =
      WEIGHTS.skillSim * skillSim +
      WEIGHTS.overlap * overlap +
      WEIGHTS.experience * experience -
      workloadPenalty;
    const finalScore = clamp01(rawFinalScore);

    return {
      userId: emp._id,
      name: emp.name,
      skills,
      experienceLevel: emp.experienceLevel ?? null,
      finalScore: round4(finalScore),
      breakdown: {
        skillSim: round4(skillSim),
        overlap: round4(overlap),
        experience: round4(experience),
        workloadPenalty: round4(workloadPenalty),
      },
      matchedSkills,
      activeTasks,
      reasons: buildReasons({
        matchedSkills,
        skillSim,
        bestPastTaskTitle: expEntry ? expEntry.bestTitle : null,
        activeTasks,
      }),
    };
  });

  scoredCandidates.sort((a, b) => {
    if (b.finalScore !== a.finalScore) {
      return b.finalScore - a.finalScore;
    }
    if (a.activeTasks !== b.activeTasks) {
      return a.activeTasks - b.activeTasks;
    }
    return a.name.localeCompare(b.name);
  });

  const topSuggestions = scoredCandidates.slice(0, TOP_N);

  task.suggestions = topSuggestions.map((s) => ({
    userId: s.userId,
    score: s.finalScore,
  }));
  task._skipVectorPayloadHook = true;
  await task.save();

  return {
    suggestions: topSuggestions,
    skippedCount,
  };
};

module.exports = {
  suggestEmployeesForTask,
  clamp01,
};
