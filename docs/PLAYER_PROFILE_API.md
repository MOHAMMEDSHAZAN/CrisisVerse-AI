# CrisisVerse AI — Player Profile & Statistics API

## Endpoints
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/players/me` | Bearer JWT | Retrieve authenticated player profile |
| `PATCH` | `/api/v1/players/me` | Bearer JWT | Update `displayName`, `preferredDifficulty`, `avatarId`, `gamePreferences` |
| `GET` | `/api/v1/players/me/statistics` | Bearer JWT | Aggregated session counts, rescued totals, best scores, XP & level |
| `GET` | `/api/v1/players/me/achievements` | Bearer JWT | Full achievement catalog with unlock status and timestamps |
| `GET` | `/api/v1/players/me/mission-history` | Bearer JWT | Paginated `MissionSessionView` history (`?page=0&size=20`) |

## Security & Integrity
- Player identity is derived strictly from `@AuthenticationPrincipal AuthenticatedPrincipal`.
- Clients cannot modify `experiencePoints`, `playerLevel`, `role`, or `verifiedCompletions` via `PATCH`.
- `PlayerProfileBackfillRunner` ensures pre-existing Phase 5B accounts receive a `PlayerProfile` idempotently.
