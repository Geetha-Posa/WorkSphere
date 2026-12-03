const User = require('../models/User');
const Team = require('../models/Team');
const bcrypt = require('bcryptjs');
const { embedText, buildEmployeeEmbeddingText } = require('../services/embeddingService');
const { ensureCollections, upsertEmployee } = require('../services/vectorStore');

const createUser = async (req, res) => {
  try {
    const { name, email, password, role, team, expertiseTags, skills } = req.body;

    if (role === 'admin') {
      return res.status(403).json({ message: 'Cannot create an admin user via this route' });
    }

    if (!['manager', 'employee'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    // Require team and verify it exists in DB for manager and employee
    if (!team || typeof team !== 'string' || !team.trim()) {
      return res.status(400).json({ message: 'Team is required for manager and employee roles' });
    }

    const teamDoc = await Team.findOne({
      name: { $regex: new RegExp(`^${team.trim()}$`, 'i') },
    });

    if (!teamDoc) {
      return res.status(400).json({ message: `Team '${team}' does not exist` });
    }

    const canonicalTeamName = teamDoc.name;

    // Check one manager per team
    if (role === 'manager') {
      const existingManager = await User.findOne({
        role: 'manager',
        team: { $regex: new RegExp(`^${canonicalTeamName}$`, 'i') },
      });

      if (existingManager) {
        return res.status(400).json({ message: `A manager already exists for team '${canonicalTeamName}'` });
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
      role,
      team: canonicalTeamName,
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
            team: user.team || null,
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
        team: user.team,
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

const getUsers = async (req, res) => {
  try {
    const users = await User.find({}).select('-password');
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { createUser, getUsers };
