const normalizeRole = (role) => {
  if (typeof role !== 'string') return role;
  return role.trim().toLowerCase();
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildTrimCaseInsensitiveRegex = (value) => {
  const trimmed = String(value || '').trim();
  return new RegExp(`^\\s*${escapeRegex(trimmed)}\\s*$`, 'i');
};

const getTeamIdString = (team) => {
  if (!team) return null;
  if (typeof team === 'object' && team._id) return String(team._id);
  return String(team);
};

const teamsEqual = (a, b) => {
  if (!a || !b) return false;
  if (typeof a === 'object' && typeof a.equals === 'function' && !a._id) {
    return a.equals(typeof b === 'object' && b._id ? b._id : b);
  }
  const idA = getTeamIdString(a);
  const idB = getTeamIdString(b);
  return Boolean(idA && idB && idA === idB);
};

module.exports = {
  normalizeRole,
  escapeRegex,
  buildTrimCaseInsensitiveRegex,
  getTeamIdString,
  teamsEqual,
};
