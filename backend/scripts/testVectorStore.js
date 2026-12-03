const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config(); // Fallback if CWD is backend

const {
  COLLECTIONS,
  ensureCollections,
  toPointId,
  upsertTask,
  removeTask,
  search,
} = require('../services/vectorStore');
const { embedText } = require('../services/embeddingService');

const run = async () => {
  const dummyMongoId = '507f1f77bcf86cd799439011';
  const sentence = 'Build a secure JWT refresh token rotation middleware in Express.';

  console.log('1. Ensuring Qdrant collections exist...');
  await ensureCollections();
  console.log('   Collections ready:', Object.values(COLLECTIONS).join(', '));

  console.log('2. Generating 768-dim Gemini embedding...');
  const docVector = await embedText(sentence, 'RETRIEVAL_DOCUMENT');
  console.log('   Embedding length:', docVector.length);

  console.log(`3. Upserting dummy task (${dummyMongoId} -> ${toPointId(dummyMongoId)})...`);
  await upsertTask(dummyMongoId, docVector, {
    team: 'Engineering',
    status: 'unassigned',
    title: 'Dummy Vector Store Test',
  });

  console.log('4. Searching back with query embedding...');
  const queryVector = await embedText(sentence, 'RETRIEVAL_QUERY');
  const results = await search(
    COLLECTIONS.TASKS,
    queryVector,
    {
      must: [
        { key: 'team', match: { value: 'Engineering' } },
        { key: 'status', match: { value: 'unassigned' } },
      ],
    },
    5
  );

  const match = results.find((r) => r.mongoId === dummyMongoId);
  console.log('   Search results:', results);
  console.log('   Matched score:', match ? match.score : 'NOT FOUND');

  console.log('5. Deleting dummy task...');
  await removeTask(dummyMongoId);
  console.log('   Deleted dummy point cleanly.');
};

run()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('testVectorStore failed:', err);
    process.exit(1);
  });
