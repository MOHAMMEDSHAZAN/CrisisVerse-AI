# CrisisVerse AI — API Authorization Matrix

| Endpoint Prefix | Public | `PLAYER` | `ADMIN` | Ownership Check |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/v1/health`, `/actuator/health` | Yes | Yes | Yes | N/A |
| `GET /api/v1/auth/csrf`, `POST /auth/register`, `/login`, `/refresh`, `/logout` | Yes | Yes | Yes | Refresh cookie + CSRF on `/refresh`, `/logout` |
| `GET /api/v1/auth/me`, `POST /auth/change-password` | No (401) | Yes | Yes | Principal `userId` |
| `GET /api/v1/campaign/missions/**` | Yes | Yes | Yes | Public catalog |
| `GET /api/v1/campaign/progress`, `/players/me/**` | No (401) | Yes | Yes | Principal `userId` |
| `/api/v1/mission-sessions/**` | No (401) | Yes | Yes | `session.userId == principal.userId` (403) |
| `/api/v1/saves/**`, `/replays/**`, `/timelines/**`, `/storage/usage` | No (401) | Yes | Yes | Owner & parent resource `userId == principal.userId` (403) |
| `/api/v1/optimization/**` | No (401) | Yes | Yes | Authenticated + per-user rate limit + Semaphore |
| `/api/v1/admin/**` | No (401) | No (403) | Yes | `@PreAuthorize` / `hasRole("ADMIN")` |
