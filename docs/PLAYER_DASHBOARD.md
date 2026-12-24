# CrisisVerse AI — Player Command Dashboard (`PlayerDashboardModal.tsx`)

- **Three Distinct Progression Scopes:** Clearly separates **Server-Verified Progression** (`experiencePoints`, `playerLevel`, `verifiedCompletions`), **Client-Reported Activity** (`unverifiedCompletions`, `reportedCiviliansRescued`, `bestReportedScore`), and **Local Browser Progression** (`localStorage`).
- **Profile Management:** Allows editing `displayName`, `preferredDifficulty`, approved `avatarId`, and updating account password (`POST /api/v1/auth/change-password`).
- **Achievements & History:** Renders server-verified achievements and paginated server mission session history (`GET /api/v1/players/me/mission-history`).
