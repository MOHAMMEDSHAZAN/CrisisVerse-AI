# CrisisVerse AI — Training Arena Architecture

- **Frontend Engine:** `frontend/src/features/championship/trainingArenaEngine.ts` implements the deterministic 12-node MDP (`Discrete(79)`, `actionMask`, seeded PRNG) with isolated `humanState` and `aiState` instances.
- **UI Modal:** `TrainingArenaModal.tsx` (launched from `ChampionshipModal`) supports **Human vs AI**, **AI Spectator Mode**, and JSON replay export.
- **Backend Persistence:** `V7__championship_sessions.sql` (`championship_sessions` table), `ChampionshipSession.java`, and `ChampionshipSessionService.java` persist owner-scoped match outcomes (`UNVERIFIED` client status, optimistic locking `@Version`, duplicate completion `409 Conflict`).
