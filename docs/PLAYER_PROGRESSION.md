# CrisisVerse AI — Player Progression & Achievements

## XP & Level Formula
- **Level Threshold:** `playerLevel = floor(experiencePoints / 500) + 1`
- **Verified Mission XP:** `150 + min(200, floor(reportedScore / 30))`
- **Idempotency:** Every XP award inserts a unique `event_key` (`VERIFIED_MISSION:{sessionId}` or `VERIFIED_ACHIEVEMENT:{userId}:{achievementId}`) into `progression_events`.

## Trust Boundary
`ProgressionService.awardVerifiedMissionProgression(session)` rejects `UNVERIFIED` and `REJECTED` sessions (`403 UNVERIFIED_PROGRESSION_REJECTED`). Until Phase 6 introduces authoritative server-side replay verification, client-reported sessions do not grant verified XP or server-verified achievements.
