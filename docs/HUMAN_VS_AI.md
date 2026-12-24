# CrisisVerse AI — Human vs AI Championship

## Fairness & Isolation Architecture
- **Identical Initial Conditions:** Both the human player and the autonomous opponent (`IsolatedAgentMatchRunner`) receive the exact same `missionId`, `seed`, `floodIntensity`, resources, and time limit.
- **Strict Isolation:** The AI opponent runs in its own background `LocalSimulationEngine` instance with zero 3D rendering overhead; neither participant can observe or mutate the other's simulation.
- **Anti-Cheat:** Time rewind (`restoreHistoricalCheckpoint`) and alternate timeline branching are disabled during competitive matches.
- **Scoring & Ties:** Winner is determined by `scoreBreakdown.totalScore` (with explicit `TIE` handling when scores are equal).
