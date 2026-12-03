const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  driveFileId:   { type: String, required: true, unique: true },
  filename:      { type: String },
  team:          { type: String },
  extractedText: { type: String },

  // ── LLM-populated summary fields ──────────────────────────────────────────
  title:    { type: String, default: null },
  summary:  { type: String, default: null },
  project:  { type: String, default: null },

  taskType: {
    type: String,
    enum: [
      'ui-design', 'backend-dev', 'frontend-dev', 'security-patch',
      'bugfix', 'infrastructure', 'content-writing', 'qa-testing',
      'research', 'documentation', 'other',
      null,   // null must appear in the enum or Mongoose rejects it
    ],
    default: null,
  },

  requiredSkills: { type: [String], default: [] },
  deliverables:   { type: [String], default: [] },

  deadline: { type: Date, default: null },

  priority: {
    type: String,
    enum: ['low', 'medium', 'high', null],
    default: null,
  },

  difficulty: {
    type: String,
    enum: ['low', 'medium', 'high', null],
    default: null,
  },

  summaryStatus: {
    type: String,
    enum: ['done', 'failed', null],
    default: 'failed',
  },

  embeddingStatus: {
    type: String,
    enum: ['done', 'failed', 'skipped'],
    default: 'skipped',
  },

  // ── Assignment / workflow fields ───────────────────────────────────────────
  status: {
    type: String,
    enum: ['unassigned', 'pending review', 'resolved'],
    default: 'unassigned',
  },

  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
}, { timestamps: true });

taskSchema.pre('save', function () {
  this._syncVectorPayload = !this.isNew && (this.isModified('status') || this.isModified('assignedTo'));
});

taskSchema.post('save', async function (doc) {
  if (!this._syncVectorPayload) return;
  try {
    const { updateTaskPayload } = require('../services/vectorStore');
    await updateTaskPayload(String(doc._id), {
      status: doc.status,
      assignedTo: doc.assignedTo ? String(doc.assignedTo) : null,
    });
  } catch (err) {
    console.error(`Failed to update Qdrant task payload on save for ${doc._id}:`, err);
  }
});

taskSchema.post('findOneAndUpdate', async function (doc) {
  if (!doc) return;
  const update = this.getUpdate() || {};
  const setFields = update.$set || {};
  const touchedStatus = 'status' in update || 'status' in setFields;
  const touchedAssignedTo = 'assignedTo' in update || 'assignedTo' in setFields;
  if (!touchedStatus && !touchedAssignedTo) return;

  const nextStatus = touchedStatus ? (setFields.status ?? update.status) : doc.status;
  const rawAssignedTo = touchedAssignedTo ? (setFields.assignedTo ?? update.assignedTo) : doc.assignedTo;

  try {
    const { updateTaskPayload } = require('../services/vectorStore');
    await updateTaskPayload(String(doc._id), {
      status: nextStatus,
      assignedTo: rawAssignedTo ? String(rawAssignedTo) : null,
    });
  } catch (err) {
    console.error(`Failed to update Qdrant task payload on findOneAndUpdate for ${doc._id}:`, err);
  }
});

taskSchema.post('findOneAndDelete', async function (doc) {
  if (!doc) return;
  try {
    const { removeTask } = require('../services/vectorStore');
    await removeTask(String(doc._id));
  } catch (err) {
    console.error(`Failed to remove Qdrant task on delete for ${doc._id}:`, err);
  }
});

taskSchema.post('deleteOne', { document: true, query: false }, async function (doc) {
  if (!doc) return;
  try {
    const { removeTask } = require('../services/vectorStore');
    await removeTask(String(doc._id));
  } catch (err) {
    console.error(`Failed to remove Qdrant task on deleteOne for ${doc._id}:`, err);
  }
});

module.exports = mongoose.model('Task', taskSchema);
