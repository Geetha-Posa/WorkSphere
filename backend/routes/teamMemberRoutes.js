const express = require('express');
const { getTeamMembers } = require('../controllers/teamController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/members', protect, authorize('manager'), getTeamMembers);

module.exports = router;
