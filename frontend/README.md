# WorkSphere Frontend

React 19, TypeScript, Vite 6, and Tailwind CSS v4 single-page application for WorkSphere.

## Setup & Commands

```bash
cd frontend
npm install
npm run dev
```

| Script | Command | Description |
| :--- | :--- | :--- |
| `dev` | `vite --port=3000 --host=0.0.0.0` | Starts the dev server on port `3000` with `/api` proxied to `http://localhost:5000`. |
| `build` | `vite build` | Builds the production bundle. |
| `preview` | `vite preview` | Previews the production build locally. |
| `lint` | `tsc --noEmit` | Runs TypeScript type-checking. |

## Environment Variables

* `DISABLE_HMR`: Optional boolean string checked in `vite.config.ts` (`DISABLE_HMR=true` disables Vite HMR and file watching).
* Note: `frontend/.env.example` contains legacy AI Studio template placeholders (`GEMINI_API_KEY`, `APP_URL`) that are not referenced by `frontend/src/`.

## Routes & Structure

* `src/api/client.ts`: `apiFetch` attaches `credentials: 'include'` and the in-memory Bearer token, and deduplicates concurrent `401 TOKEN_EXPIRED` refreshes via `requestTokenRefresh()`.
* `src/App.tsx`: Restores the session via `POST /api/auth/refresh` on load and handles role-gated views:
  * `/login`: `LoginPage`
  * `/admin`: `AdminPanel` (create/list teams and users)
  * `/manager`: `ManagerPanel` (trigger Drive sync and view team tasks)
  * `/employee`: `EmployeePanel` (view assigned tasks)
  * Unauthorized or mismatched role routes render `AccessDenied`.
