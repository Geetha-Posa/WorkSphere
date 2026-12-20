const { listFilesInTeamFolder, downloadFileBuffer } = require('../services/driveService');
const { extractTextFromBuffer } = require('../services/ocrClient');
const { summarizeTask } = require('../services/llmService');
const { embedText, buildEmbeddingText } = require('../services/embeddingService');
const { ensureCollections, upsertTask } = require('../services/vectorStore');
const Task = require('../models/Task');
const Team = require('../models/Team');
const { getTeamFolderId } = require('../config/driveConfig');

const syncTeamDriveFiles = async (req, res) => {
  try {
    // Priority: parameter team or user's assigned team
    const teamParam = req.params.team || (req.user && req.user.team);

    if (!teamParam) {
      return res.status(400).json({ message: 'Team is required for Drive sync.' });
    }

    const folderId = await getTeamFolderId(teamParam);
    if (!folderId) {
      return res.status(400).json({
        message: `No Google Drive folder configured for team '${teamParam}'.`,
      });
    }

    // Determine task's team from the Team document that owns this driveFolderId
    const ownerTeam = await Team.findOne({ driveFolderId: folderId });
    if (!ownerTeam) {
      return res.status(400).json({
        message: `No Team record found owning Drive folder '${folderId}'.`,
      });
    }

    const files = await listFilesInTeamFolder(ownerTeam._id);

    // Process new files
    let newTasksCount = 0;
    let skippedCount = 0;
    let collectionsEnsured = false;

    for (const file of files) {
      try {
        const existingTask = await Task.findOne({ driveFileId: file.id });
        if (existingTask) {
          console.log(`Task for file ${file.name} already exists. Skipping.`);
          skippedCount++;
          continue;
        }

        console.log(`Downloading file: ${file.name} (${file.id})`);
        const buffer = await downloadFileBuffer(file.id);
        
        console.log(`Extracting text for: ${file.name}`);
        const extractedText = await extractTextFromBuffer(buffer, file.name);
        
        console.log(`\n--- Extracted Text for ${file.name} ---\n`);
        console.log(extractedText);
        console.log(`\n---------------------------------------\n`);

        console.log(`Summarizing task with Gemini for: ${file.name}`);
        const summaryData = await summarizeTask(extractedText);

        const taskData = {
          driveFileId: file.id,
          filename: file.name,
          mimeType: file.mimeType || null,
          team: ownerTeam._id,
          extractedText: extractedText,
          status: 'unassigned',
          title: summaryData ? summaryData.title : null,
          summary: summaryData ? summaryData.summary : null,
          project: summaryData ? summaryData.project : null,
          taskType: summaryData ? summaryData.taskType : null,
          requiredSkills: summaryData ? summaryData.requiredSkills : [],
          deliverables: summaryData ? summaryData.deliverables : [],
          deadline: summaryData ? summaryData.deadline : null,
          priority: summaryData ? summaryData.priority : null,
          difficulty: summaryData ? summaryData.difficulty : null,
          summaryStatus: summaryData ? 'done' : 'failed',
        };

        const newTask = new Task(taskData);
        await newTask.save();
        newTasksCount++;

        if (newTask.summaryStatus === 'done') {
          try {
            if (!collectionsEnsured) {
              await ensureCollections();
              collectionsEnsured = true;
            }
            const embeddingText = buildEmbeddingText(newTask);
            const vector = await embedText(embeddingText, 'RETRIEVAL_DOCUMENT');
            await upsertTask(String(newTask._id), vector, {
              mongoId: String(newTask._id),
              team: String(ownerTeam._id),
              status: newTask.status,
              assignedTo: newTask.assignedTo ? String(newTask.assignedTo) : null,
              taskType: newTask.taskType || null,
              priority: newTask.priority || null,
              difficulty: newTask.difficulty || null,
            });
            newTask.embeddingStatus = 'done';
            await newTask.save();
          } catch (embedErr) {
            console.error(`Failed to embed task ${newTask._id} (${file.name}):`, embedErr);
            try {
              newTask.embeddingStatus = 'failed';
              await newTask.save();
            } catch (statusErr) {
              console.error(`Failed to update embeddingStatus for task ${newTask._id}:`, statusErr.message);
            }
          }
        }

      } catch (err) {
        console.error(`Failed to process ${file.name}:`, err.message);
      }
    }

    return res.status(200).json({
      message: `Sync complete. ${newTasksCount} new tasks created, ${skippedCount} skipped.`,
      newTasksCount,
      skippedCount,
      files,
    });
  } catch (error) {
    console.error('Drive Sync Error:', error.message);

    if (error.message.includes('No Google Drive folder configured')) {
      return res.status(400).json({ message: error.message });
    }

    if (
      error.message.includes('GOOGLE_SERVICE_ACCOUNT_JSON') ||
      error.message.includes('parse')
    ) {
      return res.status(500).json({ message: `Drive authentication configuration error: ${error.message}` });
    }

    return res.status(502).json({
      message: error.message || 'Google Drive API error during file sync.',
    });
  }
};

module.exports = {
  syncTeamDriveFiles,
};
