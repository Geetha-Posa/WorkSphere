const { DEFAULT_SKILL_SUGGESTIONS } = require('../constants/skills');

/**
 * @desc Get default suggested skills for UI chips
 * @route GET /api/skills/suggestions
 * @access Private (Any logged-in user)
 */
const getSkillSuggestions = (req, res) => {
  return res.status(200).json(DEFAULT_SKILL_SUGGESTIONS);
};

module.exports = {
  getSkillSuggestions,
};
