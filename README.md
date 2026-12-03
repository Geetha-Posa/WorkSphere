# WorkSphere

WorkSphere is an IT task-assignment platform with `admin`, `manager`, and `employee` roles. Managers sync task documents from team-specific Google Drive folders (via a Google Service Account), and the system extracts text, summarizes tasks into structured fields, and generates vector embeddings to support assignee matching.

## Features by Role

| Role | Implemented Capabilities | Planned |
| :--- | :--- | :--- |
| **Admin** | Create teams linked to verified Google Drive folder IDs (`POST /api/teams`); create `manager` and `employee` accounts (`POST /api/users`, enforcing one manager per team); view existing teams and users. | Edit/delete team and user management UI; UI input for employee `skills`. |
| **Manager** | Trigger Google Drive sync for a team (`POST /api/drive/sync/:team`); view synced team tasks (`GET /api/tasks/mine`). | View full AI-extracted task details in UI; suggest and rank candidate assignees; assign tasks and update task statuses. |
| **Employee** | View assigned tasks (`GET /api/tasks/mine`). | Receive task assignments from manager workflow; update task status (`pending review`, `resolved`). |

## Architecture & Tech Stack

WorkSphere runs as three services backed by MongoDB, Qdrant Cloud, Google Drive, and Google Gemini:

* **Frontend (`frontend/`):** React 19, TypeScript, Vite 6, Tailwind CSS v4. Runs on port `3000` and proxies `/api` requests to the backend.
* **Backend (`backend/`):** Node.js, Express 5, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `googleapis`, `@google/generative-ai`, `@qdrant/js-client-rest`. Runs on port `5000`.
* **OCR Service (`ocr-service/`):** Python, FastAPI, Uvicorn, IBM Docling (with RapidOCR for scanned documents). Runs on port `8001`.
* **Databases:** MongoDB (primary data store) and Qdrant Cloud (vector index).

## Pipeline Diagrams

### Implemented Ingestion & Embedding Flow

```mermaid
flowchart LR
    A[Google Drive File] --> B[Download Buffer<br/>driveService.js]
    B --> C[OCR Service :8001<br/>Docling + RapidOCR]
    C --> D[Gemini Summary<br/>Structured JSON]
    D --> E[(MongoDB Task)]
    E --> F[Gemini Embedding<br/>768 dims, L2-normalized]
    F --> G[(Qdrant Cloud<br/>tasks / employees)]
```

### Planned Assignee Suggestion Flow

```mermaid
flowchart LR
    A[Suggest Assignee Trigger] --> B[Embed Task<br/>768 dims]
    B --> C[(Qdrant Search<br/>employees & past tasks)]
    C --> D[Load Full Records<br/>from MongoDB]
    D --> E[Rank Candidates]
```

## Data Model

**MongoDB is the source of truth.** Vector embeddings are never stored in MongoDB.

* **MongoDB (`backend/models/`):**
  * `Task`: `driveFileId`, `filename`, `team`, `extractedText`, AI summary fields (`title`, `summary`, `project`, `taskType`, `requiredSkills`, `deliverables`, `deadline`, `priority`, `difficulty`), `summaryStatus` (`done`, `failed`, `null`), `embeddingStatus` (`done`, `failed`, `skipped`), `status` (`unassigned`, `pending review`, `resolved`), and `assignedTo`.
  * `User`: `name`, `email`, `password` (bcrypt hash), `role` (`admin`, `manager`, `employee`), `team`, `expertiseTags`, and `skills`.
  * `Team`: `name` (unique, case-insensitive collation) and `driveFolderId`.
  * `RefreshToken`: `user`, `tokenHash` (SHA-256), `expiresAt` (TTL index), `revokedAt`, and `replacedBy`.
* **Qdrant Cloud (`backend/services/vectorStore.js`):**
  * Collections `tasks` and `employees`, each configured for 768-dimensional vectors with `Cosine` distance and keyword payload indexes on `team`, `status`, and `role`.
  * Task point payload: `{ mongoId, team, status, assignedTo, taskType, priority, difficulty }`.
  * Employee point payload: `{ mongoId, team, role }`.

## Implementation Status

* **Done:**
  * JWT access tokens (in-memory on client) with `HttpOnly` refresh token cookie rotation and reuse detection.
  * `Team` model and Admin team creation with live Google Drive folder verification.
  * `User` model and Admin user creation with `skills` support and Qdrant employee upsert.
  * Drive sync pipeline: file listing, deduplication by `driveFileId`, binary download, Docling OCR extraction, Gemini structured summarization, and 768-dim Gemini embedding upsert to Qdrant.
  * Mongoose lifecycle hooks to update Qdrant task payloads on `status`/`assignedTo` changes, re-embed users on `skills` changes, and delete Qdrant points on task/user deletion.
  * CLI scripts: `resummarize.js`, `embedBackfill.js`, and `testVectorStore.js`.
* **Planned:**
  * Suggestion ranking endpoint and candidate scoring logic.
  * Task assignment and status-update endpoints.
  * Manager UI for viewing extracted task metadata and assigning tasks, and full end-to-end populated assigned-tasks workflow for employees.
  * Admin UI fields for `skills` and team/user edit and delete flows.

## Folder Structure

```text
WorkSphere/
├── backend/
│   ├── config/          # MongoDB connection and team Drive folder lookup
│   ├── controllers/     # Auth, users, teams, Drive sync, and task handlers
│   ├── middleware/      # JWT verification (protect) and role guard (authorize)
│   ├── models/          # Mongoose schemas: User, Team, Task, RefreshToken
│   ├── routes/          # Express route definitions (/api/*)
│   ├── scripts/         # resummarize.js, embedBackfill.js, testVectorStore.js
│   ├── services/        # Drive API, OCR client, Gemini LLM, Gemini embeddings, Qdrant
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/         # apiFetch wrapper with single-flight token refresh
│   │   └── components/  # Header, LoginPage, AdminPanel, ManagerPanel, EmployeePanel, AccessDenied
│   ├── package.json
│   └── vite.config.ts
├── ocr-service/
│   ├── main.py          # FastAPI app wrapping Docling DocumentConverter
│   └── requirements.txt
└── README.md
```

## Full-System Setup Order

1. **MongoDB Atlas URI:** Provision a MongoDB database and copy its connection string into `MONGODB_URI`.
2. **Google Drive Service Account & Shared Folders:** Create a Google Cloud service account with Drive API enabled, share each team's Google Drive folder with the service account email, and serialize the credentials JSON into `GOOGLE_SERVICE_ACCOUNT_JSON`.
3. **Gemini API Key & Models:** Obtain a `GEMINI_API_KEY` and configure both `GEMINI_MODEL` (summarization) and `GEMINI_EMBED_MODEL` (embeddings).
4. **Qdrant Cluster URL & API Key:** Set `QDRANT_URL` (including port `:6333`, e.g., `https://<cluster-id>.<region>.aws.cloud.qdrant.io:6333`) and a database `QDRANT_API_KEY` created from the cluster's API Keys tab.
5. **Start the OCR Service (`ocr-service/`):**
   ```bash
   cd ocr-service
   uvicorn main:app --port 8001
   ```
6. **Start the Backend (`backend/`):**
   ```bash
   cd backend
   npm install
   npm run dev
   ```
7. **Start the Frontend (`frontend/`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## First-Run Checklist

1. Create an admin user directly in MongoDB (TODO: confirm — no admin seed script exists in the repository; `POST /api/users` blocks creating `admin` users).
2. Log in at `http://localhost:3000/login` as the admin, create a team with a shared Google Drive folder ID, and create a `manager` account for that team.
3. Log in as the manager at `http://localhost:3000/login`, upload at least one PDF or document to the team's Google Drive folder, and click **Sync now**.
4. Verify in MongoDB that the newly created `Task` document has `summaryStatus: "done"` and `embeddingStatus: "done"`.
5. Verify in Qdrant Cloud (under the `tasks` collection) that a point exists with `payload.mongoId` matching the MongoDB `Task._id`.

## Sub-Project Documentation

* [Backend README](backend/README.md)
* [OCR Service README](ocr-service/README.md)
* [Frontend README](frontend/README.md)
