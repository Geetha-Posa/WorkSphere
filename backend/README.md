# WorkSphere Backend

Express 5 + Mongoose 9 REST API for authentication, team and user provisioning, Google Drive ingestion, Gemini summarization, Gemini embeddings, and Qdrant vector storage.

## Setup

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Create `backend/.env` from `backend/.env.example` and populate all required values.
3. Ensure MongoDB, the OCR service (`http://localhost:8001`), and Qdrant Cloud are reachable.
4. Start the server:
   ```bash
   npm run dev
   ```

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | HTTP port for the Express server. |
| `MONGODB_URI` | Yes | — | MongoDB connection string used by the server and CLI scripts. |
| `ACCESS_TOKEN_SECRET` | Yes* | — | Signing secret for JWT access tokens. Falls back to `JWT_SECRET` if unset. |
| `JWT_SECRET` | Yes* | — | Legacy fallback secret for JWT access tokens when `ACCESS_TOKEN_SECRET` is unset. |
| `ACCESS_TOKEN_TTL` | No | `15m` | Expiration duration passed to `jsonwebtoken` for access tokens. |
| `REFRESH_TOKEN_TTL_DAYS` | No | `7` | Refresh token lifetime in days (stored in MongoDB and cookie `maxAge`). |
| `CLIENT_URL` | No | `http://localhost:3000` | Allowed CORS origin for credentialed requests from the frontend. |
| `NODE_ENV` | No | — | When set to `production`, refresh cookies default to `secure: true`. |
| `COOKIE_SAME_SITE` | No | `lax` | Refresh cookie `SameSite` attribute (`lax`, `strict`, or `none`). Also checks `SAME_SITE`. |
| `COOKIE_SECURE` | No | `NODE_ENV === 'production'` | Refresh cookie `Secure` flag (`true`/`false`); forced `true` if `COOKIE_SAME_SITE=none`. Also checks `SECURE`. |
| `OCR_SERVICE_URL` | No | `http://localhost:8001` | Base URL for the Python Docling OCR service. |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Yes | — | Single-line JSON string of Google Service Account credentials with `drive.readonly` access. |
| `GEMINI_API_KEY` | Yes | — | Google Gemini API key used for both summarization and embeddings. |
| `GEMINI_MODEL` | Yes | — | Gemini model name for structured task summarization. |
| `GEMINI_EMBED_MODEL` | Yes | — | Gemini model name for 768-dimensional embeddings. |
| `QDRANT_URL` | Yes | — | Qdrant Cloud cluster URL including port `:6333`. |
| `QDRANT_API_KEY` | Yes | — | Database API key for the target Qdrant cluster. |

## npm Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `start` | `node server.js` | Run the backend server directly. |
| `dev` | `nodemon server.js` | Run the backend server with auto-reload during development. |
| `test` | `echo "Error: no test specified" && exit 1` | Placeholder; no automated test runner is configured. |

## API Routes

### Health

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | Returns `"API is running..."`. |

### Authentication (`/api/auth`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Validates email and password, returns `{ accessToken, user }`, sets `HttpOnly` `refreshToken` cookie. |
| `POST` | `/api/auth/refresh` | `refreshToken` cookie | Rotates refresh token with reuse detection; returns fresh `{ accessToken, user }`. |
| `POST` | `/api/auth/logout` | `refreshToken` cookie | Revokes presented refresh token in MongoDB, clears cookie, returns `204`. |

### Users (`/api/users`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/users` | `protect`, `admin` | Creates a `manager` (max one per team) or `employee`, normalizes `skills`, and upserts to Qdrant `employees`. |
| `GET` | `/api/users` | `protect`, `admin` | Lists all users excluding `password`. |

### Teams (`/api/teams`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/teams` | `protect` (any role) | Returns full `Team` records for `admin`; returns `{ _id, name }` only for other roles. |
| `POST` | `/api/teams` | `protect`, `admin` | Verifies folder access via Google Drive API, then creates the `Team`. |

### Drive Sync (`/api/drive`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/drive/sync/:team` | `protect`, `manager` or `admin` | Lists non-trashed Drive files, skips existing `driveFileId`s, runs OCR + Gemini summary + Gemini embedding + Qdrant upsert. |

### Tasks (`/api/tasks`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks/mine` | `protect` (any role) | Returns team tasks for `manager`, assigned tasks for `employee`, or `[]` for `admin` (excludes `extractedText`). |

## Scripts (`backend/scripts/`)

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `resummarize.js` | `node scripts/resummarize.js` | Queries MongoDB tasks where `summaryStatus !== "done"`, re-runs Gemini summarization on `extractedText`, and updates summary fields. |
| `embedBackfill.js` | `node scripts/embedBackfill.js` | Embeds and upserts all tasks with `summaryStatus === "done"` and `embeddingStatus !== "done"`, and all employees with non-empty `skills`. Does not call OCR or Drive. |
| `testVectorStore.js` | `node scripts/testVectorStore.js` | Runs `ensureCollections()`, embeds a sample sentence, upserts a dummy point, queries it back, prints the score, and deletes the dummy point. |

## Troubleshooting

| Symptom / Error | Cause | Resolution |
| :--- | :--- | :--- |
| `jwt expired` / `401` on refresh | Access token expired and the refresh token is missing, expired, or triggered reuse detection (e.g., rapid page reloads). | Log in again at `/login`. |
| Gemini `503` or `429` | Upstream Gemini overload or rate-limit/quota exhaustion. | Retry later or switch `GEMINI_MODEL` to a lighter model, then run `node scripts/resummarize.js` and `node scripts/embedBackfill.js`. |
| Qdrant `403 Forbidden` | Wrong key type, wrong cluster, or missing permissions. | Generate a database API key from that exact Qdrant cluster's **API Keys** tab (not a Cloud management key) and verify `QDRANT_URL` includes `:6333`. |
| Tasks saved with empty summary fields | Gemini summarization failed during Drive sync (`summaryStatus: "failed"`, `embeddingStatus: "skipped"`). | Check `GEMINI_API_KEY` and `GEMINI_MODEL`, then run `node scripts/resummarize.js` followed by `node scripts/embedBackfill.js`. |
