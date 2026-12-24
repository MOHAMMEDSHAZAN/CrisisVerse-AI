# CrisisVerse AI — Crisis Replay & Time Travel Engine

## Replay Reconstruction
`reconstructRecordingToTick(recording, targetTick)` (`simulation-engine/src/temporal/replayEngine.ts`) performs fast, deterministic seeking:
1. Selects the latest `SimulationSnapshot` in `recording.checkpoints` with `tick <= targetTick`.
2. Restores state and PRNG state into an isolated `LocalSimulationEngine` instance.
3. Steps forward tick-by-tick, applying recorded valid `SimulationCommand`s at their exact `tick` in `executionOrder`.

## Time Travel (Deterministic State Restoration)
In single-player and sandbox modes, players can inspect historical checkpoints and restore an earlier state. Restoring a checkpoint trims future commands from the active timeline (`commandLog.slice(0, snapshot.commandLogLength)`) so stale future commands never leak into the new branch. Time rewind is disabled in competitive **Human vs AI Championship** mode.

## Security & Validation
`validateAndImportRecording()` enforces a `2 MB` size limit, version check (`REPLAY_FORMAT_VERSION = 1`), and structural validation without executing any code.
