const mongoose = require('mongoose');
const User = require('../models/User');
const Team = require('../models/Team');
const bcrypt = require('bcryptjs');
const { embedText, buildEmployeeEmbeddingText } = require('../services/embeddingService');
const { ensureCollections, upsertEmployee } = require('../services/vectorStore');
const {
  normalizeRole,
  buildTrimCaseInsensitiveRegex,
  getTeamIdString,
} = require('../constants/teams');

const createUser = async (req, res) => {
  try {
    const { name, email, password, role, team, expertiseTags, skills } = req.body;
    const normalizedRole = normalizeRole(role);

    if (normalizedRole === 'admin') {
      return res.status(403).json({ message: 'Cannot create an admin user via this route' });
    }

    if (!['manager', 'employee'].includes(normalizedRole)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    // Require team and verify it exists in DB for manager and employee
    if (!team) {
      return res.status(400).json({ message: 'Team is required for manager and employee roles' });
    }

    let teamDoc = null;
    if (mongoose.Types.ObjectId.isValid(team)) {
      teamDoc = await Team.findById(team);
    }
    if (!teamDoc && typeof team === 'string' && team.trim()) {
      teamDoc = await Team.findOne({
        name: { $regex: buildTrimCaseInsensitiveRegex(team) },
      });
    }

    if (!teamDoc) {
      return res.status(400).json({ message: `Team '${team}' does not exist` });
    }

    // Check one manager per team
    if (normalizedRole === 'manager') {
      const existingManager = await User.findOne({
        role: 'manager',
        team: teamDoc._id,
      });

      if (existingManager) {
        return res.status(400).json({ message: `A manager already exists for team '${teamDoc.name}'` });
      }
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const normalizedSkills = Array.isArray(skills)
      ? skills.map((s) => String(s).trim()).filter(Boolean)
      : [];

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: normalizedRole,
      team: teamDoc._id,
      expertiseTags: expertiseTags || [],
      skills: normalizedSkills,
    });

    if (user) {
      try {
        const embeddingText = buildEmployeeEmbeddingText(user);
        if (embeddingText) {
          await ensureCollections();
          const vector = await embedText(embeddingText, 'RETRIEVAL_DOCUMENT');
          await upsertEmployee(String(user._id), vector, {
            mongoId: String(user._id),
            team: getTeamIdString(user.team),
            role: user.role,
          });
        }
      } catch (embedErr) {
        console.error(`Failed to embed/upsert user ${user._id}:`, embedErr);
      }

      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        team: getTeamIdString(user.team),
        expertiseTags: user.expertiseTags,
        skills: user.skills,
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

const ALLOWED_EXPERIENCE_LEVELS = new Set(['junior', 'mid', 'senior']);
const MAX_SKILLS_COUNT = 15;
const MAX_SKILL_LENGTH = 40;

const formatProfileResponse = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  team: user.team,
  skills: Array.isArray(user.skills) ? user.skills : [],
  experienceLevel: user.experienceLevel ?? null,
  embeddingStatus: user.embeddingStatus || 'skipped',
});

const normalizeAndValidateSkills = (rawSkills) => {
  if (!Array.isArray(rawSkills)) {
    return { error: 'Skills must be an array of strings.' };
  }

  const seen = new Set();
  const normalized = [];

  for (const item of rawSkills) {
    if (typeof item !== 'string') {
      return { error: 'Each skill must be a string.' };
    }
    const trimmed = item.trim();
    if (!trimmed) continue;

    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;

    if (trimmed.length > MAX_SKILL_LENGTH) {
      return { error: `Skill "${trimmed}" exceeds the maximum length of ${MAX_SKILL_LENGTH} characters.` };
    }

    seen.add(lower);
    normalized.push(trimmed);
  }

  if (normalized.length > MAX_SKILLS_COUNT) {
    return { error: `A maximum of ${MAX_SKILLS_COUNT} skills is allowed.` };
  }

  return { skills: normalized };
};

const getUsers = async (req, res) => {
  try {
    const users = await User.find({}).select('-password');
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc Get current user's profile
 * @route GET /api/users/me
 * @access Private (Any logged-in user)
 */
const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    return res.status(200).json(formatProfileResponse(user));
  } catch (error) {
    console.error('Error fetching profile:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc Update current user's profile (skills, experienceLevel, and name)
 * @route PUT /api/users/me
 * @access Private (Any logged-in user)
 */
const updateMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { skills, experienceLevel, name } = req.body || {};

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Name must be a non-empty string.' });
      }
      user.name = name.trim();
    }

    if (skills !== undefined) {
      const { skills: normalizedSkills, error } = normalizeAndValidateSkills(skills);
      if (error) {
        return res.status(400).json({ message: error });
      }
      user.skills = normalizedSkills;
    }

    if (experienceLevel !== undefined) {
      if (experienceLevel === null || experienceLevel === '') {
        user.experienceLevel = null;
      } else if (typeof experienceLevel === 'string' && ALLOWED_EXPERIENCE_LEVELS.has(experienceLevel)) {
        user.experienceLevel = experienceLevel;
      } else {
        return res.status(400).json({ message: 'Experience level must be junior, mid, or senior.' });
      }
    }

    if (typeof user.role === 'string') {
      user.role = normalizeRole(user.role);
    }

    // Explicitly manage Qdrant re-embedding below so we can track embeddingStatus reliably
    user._skipSkillsVectorHook = true;
    await user.save();

    if (normalizeRole(user.role) === 'employee') {
      let nextEmbeddingStatus = 'skipped';
      try {
        const embeddingText = buildEmployeeEmbeddingText(user);
        if (embeddingText) {
          await ensureCollections();
          const vector = await embedText(embeddingText, 'RETRIEVAL_DOCUMENT');
          await upsertEmployee(String(user._id), vector, {
            mongoId: String(user._id),
            team: getTeamIdString(user.team),
            role: user.role,
          });
          nextEmbeddingStatus = 'done';
        }
      } catch (embedErr) {
        console.error(`Failed to embed/upsert employee ${user._id} on profile update:`, embedErr);
        nextEmbeddingStatus = 'failed';
      }

      await User.updateOne({ _id: user._id }, { $set: { embeddingStatus: nextEmbeddingStatus } });
      user.embeddingStatus = nextEmbeddingStatus;
    }

    return res.status(200).json(formatProfileResponse(user));
  } catch (error) {
    console.error('Error updating profile:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc Change current user's password
 * @route PUT /api/users/me/password
 * @access Private (Any logged-in user)
 */
const updateMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (
      typeof currentPassword !== 'string' ||
      currentPassword.length === 0 ||
      typeof newPassword !== 'string' ||
      newPassword.length === 0
    ) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters long.' });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({ message: 'New password must differ from your current password.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user._skipSkillsVectorHook = true;
    await user.save();

    return res.status(200).json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Error updating password:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createUser,
  getUsers,
  getMyProfile,
  updateMyProfile,
  updateMyPassword,
};
