const express = require('express');
const router = express.Router();
const {
  getMyTasks,
  getTaskById,
  suggestEmployees,
  assignTask,
  submitTaskWork,
  approveTask,
  reassignTask,
  streamTaskFile,
} = require('../controllers/taskController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/mine', protect, getMyTasks);
router.get('/:id/file', protect, streamTaskFile);
router.get('/:id', protect, getTaskById);
router.post('/:id/suggest', protect, authorize('manager'), suggestEmployees);
router.put('/:id/assign', protect, authorize('manager'), assignTask);
router.put('/:id/submit', protect, submitTaskWork);
router.put('/:id/approve', protect, authorize('manager'), approveTask);
router.put('/:id/reassign', protect, authorize('manager'), reassignTask);

module.exports = router;
