const mongoose = require('mongoose');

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
    },
    team: {
      type: String,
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
  },
  {
    timestamps: true,
  }
);

const syncEmployeeVector = async (doc) => {
  const { embedText, buildEmployeeEmbeddingText } = require('../services/embeddingService');
  const { ensureCollections, upsertEmployee } = require('../services/vectorStore');

  const text = buildEmployeeEmbeddingText(doc);
  if (!text) return;

  await ensureCollections();
  const vector = await embedText(text, 'RETRIEVAL_DOCUMENT');
  await upsertEmployee(String(doc._id), vector, {
    mongoId: String(doc._id),
    team: doc.team || null,
    role: doc.role,
  });
};

userSchema.pre('save', function () {
  this._syncSkillsVector = !this.isNew && this.isModified('skills');
});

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
