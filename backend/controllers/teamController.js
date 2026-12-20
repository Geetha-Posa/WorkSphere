const Team = require('../models/Team');
const User = require('../models/User');
const Task = require('../models/Task');
const { verifyFolderAccess } = require('../services/driveService');
const { normalizeRole, buildTrimCaseInsensitiveRegex } = require('../constants/teams');

/**
 * @desc Get all teams
 * @route GET /api/teams
 * @access Private (Any role)
 */
const getTeams = async (req, res) => {
  try {
    const isAdmin = req.user && normalizeRole(req.user.role) === 'admin';
    if (isAdmin) {
      const teams = await Team.find({})
        .select('_id name driveFolderId createdAt updatedAt')
        .sort({ name: 1 });
      return res.status(200).json(
        teams.map((t) => ({
          _id: t._id,
          name: t.name,
          driveFolderId: t.driveFolderId,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
        }))
      );
    } else {
      const teams = await Team.find({}).select('_id name').sort({ name: 1 });
      return res.status(200).json(teams.map((t) => ({ _id: t._id, name: t.name })));
    }
  } catch (error) {
    console.error('Error fetching teams:', error);
    return res.status(500).json({ message: 'Server error fetching teams' });
  }
};

/**
 * @desc Create a team
 * @route POST /api/teams
 * @access Private (Admin only)
 */
const createTeam = async (req, res) => {
  try {
    const { name, driveFolderId } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Team name is required' });
    }

    if (!driveFolderId || typeof driveFolderId !== 'string' || !driveFolderId.trim()) {
      return res.status(400).json({ message: 'Drive folder ID is required' });
    }

    const trimmedFolderId = driveFolderId.trim();

    // Check duplicate name (case-insensitive)
    const existingTeam = await Team.findOne({
      name: { $regex: buildTrimCaseInsensitiveRegex(name) },
    });

    if (existingTeam) {
      return res.status(409).json({
        message: `A team named '${existingTeam.name}' already exists`,
      });
    }

    // Verify folder is reachable with service account (drive.files.get on folder ID, drive.readonly)
    try {
      await verifyFolderAccess(trimmedFolderId);
    } catch (driveErr) {
      return res.status(400).json({
        message: 'Folder not found or not shared with the service account',
      });
    }

    // Save team keeping name as typed
    const team = await Team.create({
      name: name.trim(),
      driveFolderId: trimmedFolderId,
    });

    return res.status(201).json(team);
  } catch (error) {
    console.error('Error creating team:', error);
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Team name already exists' });
    }
    return res.status(500).json({ message: 'Server error creating team' });
  }
};

/**
 * @desc Get members of the logged-in manager's team with active task counts
 * @route GET /api/team/members
 * @access Private (Manager only)
 */
const getTeamMembers = async (req, res) => {
  try {
    const managerTeamId = req.user && req.user.team;
    if (!managerTeamId) {
      return res.status(200).json([]);
    }

    const employees = await User.find({
      role: 'employee',
      team: managerTeamId,
    })
      .select('_id name email skills experienceLevel')
      .sort({ name: 1 });

    const employeeIds = employees.map((emp) => emp._id);
    let activeCountMap = new Map();

    if (employeeIds.length > 0) {
      const taskCounts = await Task.aggregate([
        {
          $match: {
            assignedTo: { $in: employeeIds },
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

      activeCountMap = new Map(
        taskCounts.map((entry) => [String(entry._id), entry.count])
      );
    }

    const result = employees.map((emp) => ({
      _id: emp._id,
      id: emp._id,
      name: emp.name,
      email: emp.email,
      skills: Array.isArray(emp.skills) ? emp.skills : [],
      experienceLevel: emp.experienceLevel ?? null,
      activeTaskCount: activeCountMap.get(String(emp._id)) || 0,
    }));

    return res.status(200).json(result);
  } catch (error) {
    console.error('Error fetching team members:', error);
    return res.status(500).json({ message: 'Server error fetching team members' });
  }
};

module.exports = {
  getTeams,
  createTeam,
  getTeamMembers,
};
