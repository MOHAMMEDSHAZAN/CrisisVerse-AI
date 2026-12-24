# CrisisVerse AI — Intelligent Decision Coach & Adaptive Difficulty

## Decision Coach (`decisionCoach.ts`)
Inspects actual `GameState` and `MissionRecording` command logs to identify measurable patterns:
- Delayed initial dispatch (`> 12s`)
- Rejected/invalid dispatch commands
- Unresolved high-priority tasks
- Hospital overload (`> 85%`) alongside underutilized shelters (`< 50%`)

Each insight includes `observedDecision`, `evidence`, `consequence`, `alternative`, and `relatedTick` for direct Replay inspection, and distinguishes player-controlled decisions from scenario factors. Explicitly labelled as **Rule-Based Simulation Analysis (Not ML)**.

## Adaptive Difficulty (`adaptiveDifficulty.ts`)
Supports `BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXPERT`, and `ADAPTIVE`. Adjusts future scenario `severityMultiplier` (`[0.75, 1.35]`) and `timeLimitMultiplier` (`[0.85, 1.25]`) based on local win rate, average score, and casualties. Never mutates an active Human vs AI match.
