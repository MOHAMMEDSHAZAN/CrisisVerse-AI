# CrisisVerse AI — Spectator Mode, Replay & Tournament Integration

- **Spectator Mode (`TrainingArenaModal.tsx`):** Supports Play, Pause, Step-by-Step execution, Restart, and JSON replay export recording `environmentVersion`, `scenarioId`, `difficulty`, `seed`, `opponent`, `mixedPolicy`, scores, and per-step `inferenceMs`.
- **Replays:** Recorded actions and model statuses are persisted in replay exports rather than re-running potentially updated checkpoints.
- **Tournament Separation:** 12-node Training Arena comparisons remain strictly separate from 36-node Bengaluru city tournaments.
