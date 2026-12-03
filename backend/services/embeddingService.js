const { GoogleGenerativeAI, TaskType } = require('@google/generative-ai');

const EMBEDDING_DIMENSION = 768;
const ALLOWED_TASK_TYPES = new Set([
  TaskType.RETRIEVAL_DOCUMENT,
  TaskType.RETRIEVAL_QUERY,
]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableError = (err) => {
  if (!err) return false;
  const status = err.status || err.statusCode || (err.response && err.response.status);
  if (status === 429 || (typeof status === 'number' && status >= 500 && status < 600)) {
    return true;
  }

  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('ratelimit') ||
    msg.includes('quota') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
};

const l2Normalize = (vector) => {
  if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `Expected embedding vector of length ${EMBEDDING_DIMENSION}, got ${Array.isArray(vector) ? vector.length : typeof vector}`
    );
  }

  let sumSq = 0;
  for (let i = 0; i < vector.length; i++) {
    const val = vector[i];
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new Error(`Invalid non-finite embedding value at index ${i}`);
    }
    sumSq += val * val;
  }

  const norm = Math.sqrt(sumSq);
  if (!Number.isFinite(norm) || norm === 0) {
    throw new Error('Embedding vector has zero L2 norm and cannot be normalized.');
  }

  return vector.map((val) => val / norm);
};

/**
 * Generates an L2-normalized 768-dimensional Gemini embedding for text.
 * @param {string} text - Input text to embed
 * @param {'RETRIEVAL_DOCUMENT'|'RETRIEVAL_QUERY'} taskType - Embedding task type
 * @returns {Promise<number[]>}
 */
const embedText = async (text, taskType) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const modelName = process.env.GEMINI_EMBED_MODEL;

  if (!apiKey || !apiKey.trim()) {
    throw new Error('GEMINI_API_KEY environment variable is missing.');
  }

  if (!modelName || !modelName.trim()) {
    throw new Error('GEMINI_EMBED_MODEL environment variable is missing.');
  }

  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('embedText requires a non-empty string.');
  }

  if (!ALLOWED_TASK_TYPES.has(taskType)) {
    throw new Error(
      `Invalid taskType "${taskType}". Expected RETRIEVAL_DOCUMENT or RETRIEVAL_QUERY.`
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey.trim());
  const model = genAI.getGenerativeModel({ model: modelName.trim() });

  const request = {
    content: {
      role: 'user',
      parts: [{ text: text.trim() }],
    },
    taskType,
    outputDimensionality: EMBEDDING_DIMENSION,
  };

  const maxRetries = 2;
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await model.embedContent(request);
      const values = result && result.embedding && result.embedding.values;
      return l2Normalize(values);
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const backoffMs = 1000 * (attempt + 1);
        console.warn(
          `Transient error during Gemini embedding (attempt ${attempt + 1}/${maxRetries + 1}): ${err.message}. Retrying in ${backoffMs}ms...`
        );
        await sleep(backoffMs);
        continue;
      }
      throw err;
    }
  }

  throw lastError;
};

const buildEmbeddingText = (task) => {
  if (!task || typeof task !== 'object') return '';
  const parts = [];
  if (task.title) parts.push(`Title: ${task.title}`);
  if (task.summary) parts.push(`Summary: ${task.summary}`);
  if (task.project) parts.push(`Project: ${task.project}`);
  if (task.taskType) parts.push(`Type: ${task.taskType}`);
  if (Array.isArray(task.requiredSkills) && task.requiredSkills.length > 0) {
    parts.push(`Required Skills: ${task.requiredSkills.join(', ')}`);
  }
  if (Array.isArray(task.deliverables) && task.deliverables.length > 0) {
    parts.push(`Deliverables: ${task.deliverables.join('; ')}`);
  }
  if (parts.length === 0 && task.filename) {
    parts.push(`Filename: ${task.filename}`);
  }
  return parts.join('\n').trim();
};

const buildEmployeeEmbeddingText = (user) => {
  if (!user || typeof user !== 'object') return '';
  const parts = [];
  if (user.role) parts.push(`Role: ${user.role}`);
  if (user.team) parts.push(`Team: ${user.team}`);
  const skills = Array.isArray(user.skills) ? user.skills.filter(Boolean) : [];
  if (skills.length > 0) {
    parts.push(`Skills: ${skills.join(', ')}`);
  }
  return parts.join('\n').trim();
};

module.exports = {
  embedText,
  l2Normalize,
  buildEmbeddingText,
  buildEmployeeEmbeddingText,
  EMBEDDING_DIMENSION,
  ALLOWED_TASK_TYPES,
};
