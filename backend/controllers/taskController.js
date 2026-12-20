const { Readable } = require('stream');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const User = require('../models/User');
const { normalizeRole, teamsEqual } = require('../constants/teams');
const { suggestEmployeesForTask } = require('../services/matchingService');
const { updateTaskPayload } = require('../services/vectorStore');
const { downloadFileBuffer, getFileMetadata } = require('../services/driveService');
const { canViewTask } = require('../utils/taskPermissions');

const getMaxFileDownloadBytes = () => {
  const parsedMb = parseFloat(process.env.MAX_FILE_DOWNLOAD_MB || '25');
  const maxMb = Number.isFinite(parsedMb) && parsedMb > 0 ? parsedMb : 25;
  return {
    maxMb,
    maxBytes: maxMb * 1024 * 1024,
  };
};

const isPreviewableMimeType = (mimeType) => {
  if (!mimeType || typeof mimeType !== 'string') return false;
  const lower = mimeType.toLowerCase().split(';')[0].trim();
  return lower === 'application/pdf' || lower.startsWith('image/');
};

const sanitizeHeaderFilename = (filename) => {
  const base = typeof filename === 'string' && filename.trim() ? filename.trim() : 'document';
  return base.replace(/[\r\n"/\\]/g, '_');
};

const TASK_POPULATE_FIELDS = [
  { path: 'assignedTo', select: 'name email' },
  { path: 'submission.submittedBy', select: 'name email' },
  { path: 'history.by', select: 'name email' },
  { path: 'history.fromEmployee', select: 'name email' },
  { path: 'history.toEmployee', select: 'name email' },
];

const formatTaskResponse = (taskDoc, role) => {
  const obj = typeof taskDoc.toObject === 'function' ? taskDoc.toObject() : { ...taskDoc };
  delete obj.extractedText;
  if (normalizeRole(role) === 'employee') {
    delete obj.driveFileId;
    delete obj.suggestions;
  }
  return obj;
};

const syncTaskVectorPayload = async (task) => {
  try {
    const assigneeId =
      task.assignedTo && typeof task.assignedTo === 'object' && task.assignedTo._id
        ? String(task.assignedTo._id)
        : task.assignedTo
          ? String(task.assignedTo)
          : null;
    await updateTaskPayload(String(task._id), {
      status: task.status,
      assignedTo: assigneeId,
    });
  } catch (qdrantErr) {
    console.error(`Failed to update Qdrant task payload for task ${task._id}:`, qdrantErr);
  }
};

const validateSubmissionNote = (rawNote) => {
  if (typeof rawNote !== 'string') {
    return { error: 'Note is required and must be a string (10-1000 characters).' };
  }
  const trimmed = rawNote.trim();
  if (trimmed.length < 10 || trimmed.length > 1000) {
    return { error: 'Note must be between 10 and 1000 characters.' };
  }
  return { note: trimmed };
};

const validateSubmissionLinks = (rawLinks) => {
  if (!Array.isArray(rawLinks)) {
    return { error: 'Links must be an array of 1 to 5 valid http/https URLs.' };
  }

  const seen = new Set();
  const normalized = [];

  for (const item of rawLinks) {
    if (typeof item !== 'string') {
      return { error: 'Each link must be a valid http or https URL.' };
    }
    const trimmed = item.trim();
    if (!trimmed) continue;

    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { error: `Invalid URL: "${trimmed}"` };
    }

    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return { error: `Only http and https URLs are allowed: "${trimmed}"` };
    }

    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      normalized.push(trimmed);
    }
  }

  if (normalized.length < 1 || normalized.length > 5) {
    return { error: 'Please provide between 1 and 5 valid http/https links.' };
  }

  return { links: normalized };
};

const getMyTasks = async (req, res) => {
  try {
    let tasks;
    const role = normalizeRole(req.user.role);
    if (role === 'manager') {
      tasks = req.user.team
        ? await Task.find({ team: req.user.team })
            .select('-extractedText')
            .populate(TASK_POPULATE_FIELDS)
        : [];
    } else if (role === 'employee') {
      tasks = await Task.find({ assignedTo: req.user.id })
        .select('-extractedText -driveFileId -suggestions')
        .populate(TASK_POPULATE_FIELDS);
    } else {
      tasks = [];
    }
    res.status(200).json(tasks);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching tasks', error: error.message });
  }
};

/**
 * @desc Get single task details if user is authorized via canViewTask
 * @route GET /api/tasks/:id
 * @access Private (Protected; 404 if not permitted)
 */
const getTaskById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    const task = await Task.findById(id).select('-extractedText');
    if (!task || !canViewTask(req.user, task)) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    await task.populate(TASK_POPULATE_FIELDS);
    return res.status(200).json(formatTaskResponse(task, req.user.role));
  } catch (error) {
    console.error('Error fetching task:', error);
    return res.status(500).json({ message: 'Server error fetching task' });
  }
};

/**
 * @desc Suggest top employees for an unassigned summarized task
 * @route POST /api/tasks/:id/suggest
 * @access Private (Manager only)
 */
const suggestEmployees = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const task = await Task.findById(id).select('-extractedText');
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    if (!teamsEqual(req.user.team, task.team)) {
      return res.status(403).json({ message: 'Not authorized to suggest employees for another team' });
    }

    if (task.summaryStatus !== 'done') {
      return res.status(409).json({
        message: 'Task summary is not ready yet. Please wait for summarization to finish.',
      });
    }

    const result = await suggestEmployeesForTask(task);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode === 503) {
      return res.status(503).json({ message: error.message });
    }
    console.error('Error suggesting employees:', error);
    return res.status(500).json({ message: 'Server error suggesting employees' });
  }
};

/**
 * @desc Assign a task to an employee in the manager's team
 * @route PUT /api/tasks/:id/assign
 * @access Private (Manager only)
 */
const assignTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { employeeId } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Task not found' });
    }

    if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: 'Valid employeeId is required' });
    }

    const task = await Task.findById(id).select('-extractedText');
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    if (!teamsEqual(req.user.team, task.team)) {
      return res.status(403).json({ message: 'Not authorized to assign tasks from another team' });
    }

    const employee = await User.findById(employeeId).select('-password');
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    if (normalizeRole(employee.role) !== 'employee') {
      return res.status(400).json({ message: 'Selected user is not an employee' });
    }

    if (!teamsEqual(employee.team, req.user.team)) {
      return res.status(400).json({ message: 'Employee does not belong to your team' });
    }

    const assignedFromSuggestion =
      Array.isArray(task.suggestions) &&
      task.suggestions.some((s) => String(s.userId) === String(employee._id));

    const previousAssignee = task.assignedTo || null;
    task.assignedTo = employee._id;
    task.status = 'assigned';
    task.assignedFromSuggestion = assignedFromSuggestion;
    task.history = Array.isArray(task.history) ? task.history : [];
    task.history.push({
      action: 'assigned',
      by: req.user._id,
      at: new Date(),
      deadline: task.deadline || null,
      fromEmployee: previousAssignee,
      toEmployee: employee._id,
    });
    task._skipVectorPayloadHook = true;
    await task.save();

    await syncTaskVectorPayload(task);

    await task.populate(TASK_POPULATE_FIELDS);
    return res.status(200).json(formatTaskResponse(task, req.user.role));
  } catch (error) {
    console.error('Error assigning task:', error);
    return res.status(500).json({ message: 'Server error assigning task' });
  }
};

/**
 * @desc Submit work for an assigned task (assigned employee only, status === 'assigned')
 * @route PUT /api/tasks/:id/submit
 * @access Private (Assigned employee only; 404 if not permitted, 409 on invalid state)
 */
const submitTaskWork = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    const task = await Task.findById(id).select('-extractedText');
    if (!task) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    const isAssignedEmployee =
      normalizeRole(req.user.role) === 'employee' &&
      task.assignedTo &&
      String(task.assignedTo) === String(req.user._id);

    if (!isAssignedEmployee) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    if (task.status !== 'assigned') {
      return res.status(409).json({
        message: `Cannot submit work when task status is "${task.status}". Task must be assigned.`,
      });
    }

    const { note, links } = req.body || {};
    const noteCheck = validateSubmissionNote(note);
    if (noteCheck.error) {
      return res.status(400).json({ message: noteCheck.error });
    }

    const linksCheck = validateSubmissionLinks(links);
    if (linksCheck.error) {
      return res.status(400).json({ message: linksCheck.error });
    }

    const now = new Date();
    task.submission = {
      note: noteCheck.note,
      links: linksCheck.links,
      submittedAt: now,
      submittedBy: req.user._id,
    };
    task.status = 'pending review';
    task.history = Array.isArray(task.history) ? task.history : [];
    task.history.push({
      action: 'submitted',
      by: req.user._id,
      at: now,
      note: noteCheck.note,
      links: linksCheck.links,
    });
    task._skipVectorPayloadHook = true;
    await task.save();

    await syncTaskVectorPayload(task);

    await task.populate(TASK_POPULATE_FIELDS);
    return res.status(200).json(formatTaskResponse(task, req.user.role));
  } catch (error) {
    console.error('Error submitting task work:', error);
    return res.status(500).json({ message: 'Server error submitting task work' });
  }
};

/**
 * @desc Approve a submitted task (manager of the task's team only, status === 'pending review')
 * @route PUT /api/tasks/:id/approve
 * @access Private (Manager of team only; 404 if not permitted, 409 on invalid state)
 */
const approveTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    const task = await Task.findById(id).select('-extractedText');
    if (!task) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    const isTeamManager =
      normalizeRole(req.user.role) === 'manager' &&
      teamsEqual(req.user.team, task.team);

    if (!isTeamManager) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    if (task.status !== 'pending review') {
      return res.status(409).json({
        message: `Cannot approve task when status is "${task.status}". Task must be pending review.`,
      });
    }

    const { rating } = req.body || {};
    let validatedRating = null;
    if (rating !== undefined && rating !== null && rating !== '') {
      const numericRating = Number(rating);
      if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
        return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
      }
      validatedRating = numericRating;
    }

    const now = new Date();
    task.status = 'resolved';
    task.resolvedAt = now;
    if (validatedRating !== null) {
      task.rating = validatedRating;
    }
    task.history = Array.isArray(task.history) ? task.history : [];
    task.history.push({
      action: 'approved',
      by: req.user._id,
      at: now,
      note: validatedRating !== null ? `Approved with rating ${validatedRating}/5` : null,
      fromEmployee: task.assignedTo || null,
    });
    task._skipVectorPayloadHook = true;
    await task.save();

    await syncTaskVectorPayload(task);

    await task.populate(TASK_POPULATE_FIELDS);
    return res.status(200).json(formatTaskResponse(task, req.user.role));
  } catch (error) {
    console.error('Error approving task:', error);
    return res.status(500).json({ message: 'Server error approving task' });
  }
};

/**
 * @desc Reassign a pending review task back to assigned with a new deadline and note
 * @route PUT /api/tasks/:id/reassign
 * @access Private (Manager of team only; 404 if not permitted, 409 on invalid state)
 */
const reassignTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    const task = await Task.findById(id).select('-extractedText');
    if (!task) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    const isTeamManager =
      normalizeRole(req.user.role) === 'manager' &&
      teamsEqual(req.user.team, task.team);

    if (!isTeamManager) {
      return res.status(404).json({ message: 'Task not found or you do not have access' });
    }

    if (task.status !== 'pending review') {
      return res.status(409).json({
        message: `Cannot reassign task when status is "${task.status}". Task must be pending review.`,
      });
    }

    const { newDeadline, note, employeeId } = req.body || {};

    if (!newDeadline) {
      return res.status(400).json({ message: 'newDeadline is required and must be a valid future date.' });
    }
    const parsedDeadline = new Date(newDeadline);
    if (Number.isNaN(parsedDeadline.getTime()) || parsedDeadline.getTime() <= Date.now()) {
      return res.status(400).json({ message: 'newDeadline must be a valid future date.' });
    }

    const noteCheck = validateSubmissionNote(note);
    if (noteCheck.error) {
      return res.status(400).json({ message: noteCheck.error });
    }

    const targetEmployeeId = employeeId
      ? String(employeeId).trim()
      : task.assignedTo
        ? String(task.assignedTo)
        : '';

    if (!targetEmployeeId || !mongoose.Types.ObjectId.isValid(targetEmployeeId)) {
      return res.status(400).json({ message: 'Valid employeeId is required.' });
    }

    const targetEmployee = await User.findById(targetEmployeeId).select('-password');
    if (!targetEmployee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    if (normalizeRole(targetEmployee.role) !== 'employee') {
      return res.status(400).json({ message: 'Selected user is not an employee' });
    }
    if (!teamsEqual(targetEmployee.team, req.user.team)) {
      return res.status(400).json({ message: 'Employee does not belong to your team' });
    }

    const previousEmployee = task.assignedTo || null;
    if (!task.originalDeadline && task.deadline) {
      task.originalDeadline = task.deadline;
    }
    task.deadline = parsedDeadline;
    task.managerNote = noteCheck.note;
    task.reassignCount = (task.reassignCount || 0) + 1;
    task.assignedTo = targetEmployee._id;
    task.status = 'assigned';
    task.submission = {
      note: null,
      links: [],
      submittedAt: null,
      submittedBy: null,
    };
    task.history = Array.isArray(task.history) ? task.history : [];
    task.history.push({
      action: 'reassigned',
      by: req.user._id,
      at: new Date(),
      note: noteCheck.note,
      deadline: parsedDeadline,
      fromEmployee: previousEmployee,
      toEmployee: targetEmployee._id,
    });
    task._skipVectorPayloadHook = true;
    await task.save();

    await syncTaskVectorPayload(task);

    await task.populate(TASK_POPULATE_FIELDS);
    return res.status(200).json(formatTaskResponse(task, req.user.role));
  } catch (error) {
    console.error('Error reassigning task:', error);
    return res.status(500).json({ message: 'Server error reassigning task' });
  }
};

/**
 * @desc Stream original document for a task if user is authorized via canViewTask
 * @route GET /api/tasks/:id/file
 * @access Private (Protected; 404 if not allowed)
 */
const streamTaskFile = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Document not found or you do not have access' });
    }

    const task = await Task.findById(id).select('driveFileId filename mimeType team assignedTo');
    if (!task || !canViewTask(req.user, task)) {
      return res.status(404).json({ message: 'Document not found or you do not have access' });
    }

    if (!task.driveFileId) {
      return res.status(404).json({ message: 'Document file is not available for this task' });
    }

    const { maxMb, maxBytes } = getMaxFileDownloadBytes();
    let mimeType = task.mimeType;

    // For older tasks without mimeType stored, fetch metadata from Drive first
    if (!mimeType) {
      try {
        const meta = await getFileMetadata(task.driveFileId);
        if (meta && meta.trashed) {
          return res.status(404).json({ message: 'Document was deleted from Google Drive.' });
        }
        if (meta && meta.size && Number(meta.size) > maxBytes) {
          return res.status(413).json({
            message: `Document exceeds the maximum download size of ${maxMb} MB.`,
          });
        }
        if (meta && meta.mimeType) {
          mimeType = meta.mimeType;
          await Task.updateOne({ _id: task._id }, { $set: { mimeType } });
        }
      } catch (metaErr) {
        return handleDriveError(res, metaErr);
      }
    }

    let buffer;
    try {
      buffer = await downloadFileBuffer(task.driveFileId);
    } catch (downloadErr) {
      return handleDriveError(res, downloadErr);
    }

    if (!buffer || !Buffer.isBuffer(buffer)) {
      return res.status(502).json({ message: 'Failed to retrieve document from Google Drive.' });
    }

    if (buffer.length > maxBytes) {
      return res.status(413).json({
        message: `Document exceeds the maximum download size of ${maxMb} MB.`,
      });
    }

    const contentType = mimeType || 'application/octet-stream';
    const safeFilename = sanitizeHeaderFilename(task.filename);
    const disposition = isPreviewableMimeType(contentType)
      ? `inline; filename="${safeFilename}"`
      : `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`;

    res.status(200);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', disposition);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Cache-Control', 'private, no-store');

    Readable.from(buffer).pipe(res);
  } catch (error) {
    console.error('Error streaming task file:', error.message);
    return res.status(500).json({ message: 'Server error retrieving document' });
  }
};

const handleDriveError = (res, err) => {
  const status = err && (err.code || err.status || (err.response && err.response.status));
  const msg = String((err && err.message) || '').toLowerCase();

  console.error('Drive document retrieval error:', err && err.message ? err.message : err);

  if (msg.includes('google_service_account_json')) {
    return res.status(500).json({ message: 'Document storage is temporarily unavailable.' });
  }

  if (status === 404 || msg.includes('not found') || msg.includes('trashed')) {
    return res.status(404).json({
      message: 'Document could not be found in Google Drive (it may have been deleted).',
    });
  }

  if (status === 403 || msg.includes('permission') || msg.includes('insufficient')) {
    return res.status(502).json({
      message: 'The server does not have access to this document in Google Drive.',
    });
  }

  return res.status(502).json({
    message: 'Unable to retrieve document from Google Drive. Please try again later.',
  });
};

module.exports = {
  getMyTasks,
  getTaskById,
  suggestEmployees,
  assignTask,
  submitTaskWork,
  approveTask,
  reassignTask,
  streamTaskFile,
};
