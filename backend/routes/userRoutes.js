const express = require('express');
const {
  createUser,
  getUsers,
  getMyProfile,
  updateMyProfile,
  updateMyPassword,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/me', protect, getMyProfile);
router.put('/me', protect, updateMyProfile);
router.put('/me/password', protect, updateMyPassword);

router.post('/', protect, authorize('admin'), createUser);
router.get('/', protect, authorize('admin'), getUsers);

module.exports = router;
