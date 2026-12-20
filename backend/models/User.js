const mongoose = require('mongoose');
const { normalizeRole, getTeamIdString } = require('../constants/teams');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      required: true,
      enum: ['admin', 'manager', 'employee'],
      trim: true,
      lowercase: true,
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
    expertiseTags: {
      type: [String],
      default: [],
    },
    skills: {
      type: [String],
      default: [],
    },
    experienceLevel: {
      type: String,
      enum: ['junior', 'mid', 'senior', null],
      default: null,
    },
    embeddingStatus: {
      type: String,
      enum: ['done', 'failed', 'skipped'],
      default: 'skipped',
    },
  },
  {
    timestamps: true,
  }
);

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.embedding;
    return ret;
  },
});

const syncEmployeeVector = async (doc) => {
  const { embedText, buildEmployeeEmbeddingText } = require('../services/embeddingService');
  const { ensureCollections, upsertEmployee } = require('../services/vectorStore');

  const text = buildEmployeeEmbeddingText(doc);
  if (!text) return;

  await ensureCollections();
  const vector = await embedText(text, 'RETRIEVAL_DOCUMENT');
  await upsertEmployee(String(doc._id), vector, {
    mongoId: String(doc._id),
    team: getTeamIdString(doc.team),
    role: doc.role,
  });
};

userSchema.pre('validate', function () {
  if (typeof this.role === 'string') {
    this.role = normalizeRole(this.role);
  }
});

userSchema.pre('save', function () {
  this._syncSkillsVector = !this._skipSkillsVectorHook && !this.isNew && this.isModified('skills');
});

const normalizeUpdateRole = function () {
  const update = this.getUpdate();
  if (!update || typeof update !== 'object') return;

  if (typeof update.role === 'string') {
    update.role = normalizeRole(update.role);
  }
  if (update.$set && typeof update.$set === 'object') {
    if (typeof update.$set.role === 'string') {
      update.$set.role = normalizeRole(update.$set.role);
    }
  }
};

userSchema.pre('findOneAndUpdate', normalizeUpdateRole);
userSchema.pre('updateOne', normalizeUpdateRole);
userSchema.pre('updateMany', normalizeUpdateRole);

userSchema.post('save', async function (doc) {
  if (!this._syncSkillsVector) return;
  try {
    await syncEmployeeVector(doc);
  } catch (err) {
    console.error(`Failed to upsert Qdrant employee on skills save for ${doc._id}:`, err);
  }
});

userSchema.post('findOneAndUpdate', async function (doc) {
  if (!doc) return;
  const update = this.getUpdate() || {};
  const setFields = update.$set || {};
  const touchedSkills = 'skills' in update || 'skills' in setFields;
  if (!touchedSkills) return;

  const updatedUser = {
    _id: doc._id,
    role: setFields.role ?? update.role ?? doc.role,
    team: setFields.team ?? update.team ?? doc.team,
    skills: setFields.skills ?? update.skills ?? doc.skills,
  };

  try {
    await syncEmployeeVector(updatedUser);
  } catch (err) {
    console.error(`Failed to upsert Qdrant employee on skills update for ${doc._id}:`, err);
  }
});

userSchema.post('findOneAndDelete', async function (doc) {
  if (!doc) return;
  try {
    const { removeEmployee } = require('../services/vectorStore');
    await removeEmployee(String(doc._id));
  } catch (err) {
    console.error(`Failed to remove Qdrant employee on delete for ${doc._id}:`, err);
  }
});

userSchema.post('deleteOne', { document: true, query: false }, async function (doc) {
  if (!doc) return;
  try {
    const { removeEmployee } = require('../services/vectorStore');
    await removeEmployee(String(doc._id));
  } catch (err) {
    console.error(`Failed to remove Qdrant employee on deleteOne for ${doc._id}:`, err);
  }
});

module.exports = mongoose.model('User', userSchema);
