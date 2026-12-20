const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config(); // Fallback if CWD is backend
const mongoose = require('mongoose');
const Task = require('../models/Task');
const User = require('../models/User');
const {
  embedText,
  buildEmbeddingText,
  buildEmployeeEmbeddingText,
} = require('../services/embeddingService');
const {
  ensureCollections,
  upsertTask,
  upsertEmployee,
} = require('../services/vectorStore');

const embedBackfill = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      console.error('MONGODB_URI environment variable is missing.');
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected for embedding backfill.');

    await ensureCollections();
    console.log('Qdrant collections verified.');

    // 1. Backfill tasks with summaryStatus === 'done' and embeddingStatus !== 'done'
    const tasks = await Task.find({
      summaryStatus: 'done',
      embeddingStatus: { $ne: 'done' },
    });
    console.log(`Found ${tasks.length} task(s) to embed.`);

    let taskSuccessCount = 0;
    let taskFailedCount = 0;

    for (const task of tasks) {
      try {
        const text = buildEmbeddingText(task);
        if (!text) {
          console.warn(`Task ${task._id} produced empty embedding text. Marking skipped.`);
          task.embeddingStatus = 'skipped';
          await task.save();
          continue;
        }

        const vector = await embedText(text, 'RETRIEVAL_DOCUMENT');
        await upsertTask(String(task._id), vector, {
          mongoId: String(task._id),
          team: task.team ? String(task.team) : null,
          status: task.status,
          assignedTo: task.assignedTo ? String(task.assignedTo) : null,
          taskType: task.taskType || null,
          priority: task.priority || null,
          difficulty: task.difficulty || null,
        });

        task.embeddingStatus = 'done';
        await task.save();
        taskSuccessCount++;
        console.log(`✓ Embedded task ${task._id} (${task.title || task.filename || 'untitled'})`);
      } catch (err) {
        console.error(`✗ Failed to embed task ${task._id}:`, err);
        try {
          task.embeddingStatus = 'failed';
          await task.save();
        } catch (saveErr) {
          console.error(`Failed to mark task ${task._id} embeddingStatus=failed:`, saveErr.message);
        }
        taskFailedCount++;
      }
    }

    // 2. Backfill all employees with skills
    const employees = await User.find({
      role: 'employee',
      skills: { $exists: true, $ne: [] },
    });
    console.log(`Found ${employees.length} employee(s) with skills to embed.`);

    let employeeSuccessCount = 0;
    let employeeFailedCount = 0;

    for (const employee of employees) {
      try {
        const text = buildEmployeeEmbeddingText(employee);
        const vector = await embedText(text, 'RETRIEVAL_DOCUMENT');
        await upsertEmployee(String(employee._id), vector, {
          mongoId: String(employee._id),
          team: employee.team ? String(employee.team) : null,
          role: employee.role,
        });
        employeeSuccessCount++;
        console.log(`✓ Embedded employee ${employee._id} (${employee.name})`);
      } catch (err) {
        console.error(`✗ Failed to embed employee ${employee._id}:`, err);
        employeeFailedCount++;
      }
    }

    console.log(
      `\nEmbedding backfill completed. Tasks: ${taskSuccessCount} done, ${taskFailedCount} failed. Employees: ${employeeSuccessCount} done, ${employeeFailedCount} failed.`
    );
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error during embedding backfill:', error);
    process.exit(1);
  }
};

embedBackfill();
