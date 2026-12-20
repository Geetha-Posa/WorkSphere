const { normalizeRole, teamsEqual } = require('../constants/teams');

/**
 * Checks whether a user is allowed to view a task's original document.
 * - admin: always
 * - manager: only if task.team matches the manager's team ObjectId
 * - employee: only if task.assignedTo matches the employee's ID
 * @param {object} user
 * @param {object} task
 * @returns {boolean}
 */
const canViewTask = (user, task) => {
  if (!user || !task) return false;

  const role = normalizeRole(user.role || '');

  if (role === 'admin') {
    return true;
  }

  if (role === 'manager') {
    return teamsEqual(user.team, task.team);
  }

  if (role === 'employee') {
    const userId = user._id ? String(user._id) : user.id ? String(user.id) : '';
    const assigneeId =
      task.assignedTo && typeof task.assignedTo === 'object' && task.assignedTo._id
        ? String(task.assignedTo._id)
        : task.assignedTo
          ? String(task.assignedTo)
          : '';
    return Boolean(userId && assigneeId && userId === assigneeId);
  }

  return false;
};

module.exports = {
  canViewTask,
};
