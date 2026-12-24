# CrisisVerse AI — Campaign Management

## Authoritative Catalog
The 5 campaign missions (`M-01`..`M-05`) are defined in `backend/src/main/resources/campaign/missions-v4.json`, aligned with `simulation-engine/src/scenarios/campaignMissions.ts` (`scenarioVersion: 4.0.0`) and seeded idempotently by `CampaignDataSeeder`.

## Prerequisite Chain (`CAMPAIGN` Mode)
`M-01 Operation Rising Waters` → `M-02 Faultline Protocol` → `M-03 Ember Cascade` → `M-04 Blackout Protocol` → `M-05 Chain Reaction`.

## Endpoints
- `GET /api/v1/campaign/missions` (Public)
- `GET /api/v1/campaign/missions/{missionId}` (Public)
- `GET /api/v1/campaign/progress` (Authenticated; returns `locked`, `completed`, `verifiedCompleted`, `bestReportedScore`, `bestVerifiedScore`, `attemptCount`)
