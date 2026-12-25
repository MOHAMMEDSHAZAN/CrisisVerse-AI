# CrisisVerse AI — Training Simulation Assumptions

- **Synthetic & Educational Only:** All disasters, road capacities, facility capacities, and casualty thresholds are synthetic engineering models designed for algorithm/RL education, not real-world emergency dispatch.
- **Episode Lifecycle:** `terminated=True` on `MISSION_COMPLETED` (all civilians rescued and evacuated), `CASUALTY_THRESHOLD_EXCEEDED` (`>= 45%` of initial population), or `FACILITY_COLLAPSE`; `truncated=True` on `HORIZON_REACHED` (`step_count >= max_steps`).
- **Disjoint Seed Splits:** `TRAIN_SEEDS` (`1000..1199`), `VALIDATION_SEEDS` (`2000..2049`), and `EVAL_SEEDS` (`3000..3049`) are strictly disjoint to prevent evaluation leakage.
