# CrisisVerse AI — Phase 7B Interview Guide

- **Markov Decision Process (MDP):** `(S, A, P, R, gamma)` where `S` is `SimulationState` projected into a bounded `Dict` observation, `A` is `Discrete(79)`, `P` is deterministic given `seed` + action, and `R` is the 8-term `RewardBreakdown`.
- **Observation & Action Spaces:** Fixed-size padded matrices (`vehicles (6,9)`, `tasks (8,6)`, `hazards (6,4)`) with binary validity masks allow neural networks to handle variable entity counts without dynamic tensor shapes.
- **Dynamic Action Masking:** `action_masks()` eliminates illegal dispatches, unreachable routes, full facilities, and duplicate assignments before policy sampling, accelerating convergence and preventing state corruption.
- **Termination vs Truncation:** `terminated=True` signals true MDP absorption (mission win/loss, zero future value), whereas `truncated=True` signals an artificial step horizon where value bootstrapping still applies in PPO/DQN.
- **Reward Hacking Prevention:** Escalating `WAIT` penalties, redundant-action penalties, and single-shot terminal bonuses prevent agents from stalling or farming duplicate commands.
- **Train/Val/Eval Separation:** Disjoint `TRAIN_SEEDS`, `VALIDATION_SEEDS`, and `EVAL_SEEDS` guarantee zero evaluation leakage.
