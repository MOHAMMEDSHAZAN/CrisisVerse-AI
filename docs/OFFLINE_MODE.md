# CrisisVerse AI — Offline Mode & Resilience

- **Health Monitoring (`useBackendHealth`):** Polls `GET /api/v1/health` with exponential backoff (`15s -> 30s -> 60s`), pauses when `document.hidden`, and exposes `CONNECTING`, `ONLINE`, `DEGRADED`, `OFFLINE` states in `ConnectionBadge`.
- **Uninterrupted Gameplay:** If the backend stops mid-mission, active 3D gameplay continues uninterrupted using `LocalSimulationEngine` and `localStorage`/`IndexedDB`.
- **Account-Isolated Pending Queues:** `missionSessionManager` and `cloudSyncService` store pending submissions/saves under user-scoped keys (`crisisverse_pending_submissions_<userId>`) so one player's queued data is never submitted under another account.
