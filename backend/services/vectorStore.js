const crypto = require('crypto');
const { QdrantClient } = require('@qdrant/js-client-rest');

const COLLECTIONS = {
  TASKS: 'tasks',
  EMPLOYEES: 'employees',
};

const VECTOR_SIZE = 768;
const DISTANCE = 'Cosine';
const PAYLOAD_INDEX_FIELDS = ['team', 'status', 'role'];

const qdrantUrl = process.env.QDRANT_URL ? process.env.QDRANT_URL.trim() : '';
const qdrantApiKey = process.env.QDRANT_API_KEY ? process.env.QDRANT_API_KEY.trim() : '';

if (!qdrantUrl || !qdrantApiKey) {
  const missing = [];
  if (!qdrantUrl) missing.push('QDRANT_URL');
  if (!qdrantApiKey) missing.push('QDRANT_API_KEY');
  const message = `[STARTUP ERROR] Missing required Qdrant environment variable(s): ${missing.join(', ')}`;
  console.error(message);
  throw new Error(message);
}

const client = new QdrantClient({
  url: qdrantUrl,
  apiKey: qdrantApiKey,
  checkCompatibility: false,
});

/**
 * Deterministically converts a 24-hex MongoDB ObjectId string into a valid RFC 4122 UUID.
 * @param {string|{toString: () => string}} mongoId
 * @returns {string}
 */
const toPointId = (mongoId) => {
  const normalized = typeof mongoId === 'string' ? mongoId.trim().toLowerCase() : String(mongoId || '').trim().toLowerCase();
  if (!/^[0-9a-f]{24}$/.test(normalized)) {
    throw new Error(`Invalid MongoDB ObjectId for Qdrant point ID: "${mongoId}"`);
  }

  const hash = crypto.createHash('sha256').update(normalized).digest('hex');
  const chars = hash.slice(0, 32).split('');
  // Set UUID version 5 nibble and RFC 4122 variant bits (10xx)
  chars[12] = '5';
  chars[16] = ((parseInt(chars[16], 16) & 0x3) | 0x8).toString(16);

  const hex = chars.join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
};

const validateVector = (vector) => {
  if (!Array.isArray(vector) || vector.length !== VECTOR_SIZE) {
    throw new Error(
      `Expected vector of length ${VECTOR_SIZE}, got ${Array.isArray(vector) ? vector.length : typeof vector}`
    );
  }
};

/**
 * Ensures the `tasks` and `employees` Qdrant collections exist with 768-dim Cosine vectors
 * and keyword payload indexes on `team`, `status`, and `role`.
 */
const ensureCollections = async () => {
  for (const collectionName of [COLLECTIONS.TASKS, COLLECTIONS.EMPLOYEES]) {
    const { exists } = await client.collectionExists(collectionName);
    if (!exists) {
      await client.createCollection(collectionName, {
        vectors: {
          size: VECTOR_SIZE,
          distance: DISTANCE,
        },
      });
    }

    for (const fieldName of PAYLOAD_INDEX_FIELDS) {
      await client.createPayloadIndex(collectionName, {
        field_name: fieldName,
        field_schema: 'keyword',
        wait: true,
      });
    }
  }
};

const upsertPoint = async (collectionName, mongoId, vector, payload = {}) => {
  validateVector(vector);
  const idStr = String(mongoId).trim();
  const pointId = toPointId(idStr);

  await client.upsert(collectionName, {
    wait: true,
    points: [
      {
        id: pointId,
        vector,
        payload: {
          ...(payload || {}),
          mongoId: idStr,
        },
      },
    ],
  });

  return pointId;
};

const upsertTask = async (mongoId, vector, payload = {}) => {
  return upsertPoint(COLLECTIONS.TASKS, mongoId, vector, payload);
};

const upsertEmployee = async (mongoId, vector, payload = {}) => {
  return upsertPoint(COLLECTIONS.EMPLOYEES, mongoId, vector, payload);
};

const updateTaskPayload = async (mongoId, payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('updateTaskPayload requires a plain payload object.');
  }
  const pointId = toPointId(mongoId);

  await client.setPayload(COLLECTIONS.TASKS, {
    wait: true,
    points: [pointId],
    payload,
  });
};

const removeTask = async (mongoId) => {
  const pointId = toPointId(mongoId);
  await client.delete(COLLECTIONS.TASKS, {
    wait: true,
    points: [pointId],
  });
};

const removeEmployee = async (mongoId) => {
  const pointId = toPointId(mongoId);
  await client.delete(COLLECTIONS.EMPLOYEES, {
    wait: true,
    points: [pointId],
  });
};

/**
 * Searches a Qdrant collection by vector similarity and optional filter.
 * @param {string} collection - Collection name ('tasks' or 'employees')
 * @param {number[]} vector - 768-dimensional query vector
 * @param {object|null|undefined} filter - Optional Qdrant filter object
 * @param {number} limit - Maximum number of results to return
 * @returns {Promise<Array<{ mongoId: string|null, score: number }>>}
 */
const search = async (collection, vector, filter = undefined, limit = 10) => {
  if (!collection || typeof collection !== 'string') {
    throw new Error('search requires a valid collection name.');
  }
  validateVector(vector);

  const queryParams = {
    query: vector,
    limit: limit ?? 10,
    with_payload: true,
  };
  if (filter) {
    queryParams.filter = filter;
  }

  const response = await client.query(collection, queryParams);
  const points = (response && response.points) || [];

  return points.map((point) => ({
    mongoId: point.payload && point.payload.mongoId ? point.payload.mongoId : null,
    score: point.score,
  }));
};

module.exports = {
  COLLECTIONS,
  VECTOR_SIZE,
  DISTANCE,
  ensureCollections,
  toPointId,
  upsertTask,
  upsertEmployee,
  updateTaskPayload,
  removeTask,
  removeEmployee,
  search,
};
