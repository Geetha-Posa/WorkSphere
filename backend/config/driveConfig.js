const mongoose = require('mongoose');
const Team = require('../models/Team');
const { buildTrimCaseInsensitiveRegex } = require('../constants/teams');

/**
 * Google Drive Team Folder Configuration
 * Reads team's Google Drive Folder ID from MongoDB (ObjectId lookup or case-insensitive name match).
 */
const getTeamFolderId = async (teamRef) => {
  if (!teamRef) {
    return null;
  }

  let team = null;

  if (teamRef instanceof mongoose.Types.ObjectId || (typeof teamRef === 'string' && mongoose.Types.ObjectId.isValid(teamRef))) {
    team = await Team.findById(teamRef);
  }

  if (!team && typeof teamRef === 'string' && teamRef.trim()) {
    team = await Team.findOne({
      name: { $regex: buildTrimCaseInsensitiveRegex(teamRef) },
    });
  }

  if (!team || !team.driveFolderId || !team.driveFolderId.trim()) {
    return null;
  }

  return team.driveFolderId.trim();
};

module.exports = {
  getTeamFolderId,
};
