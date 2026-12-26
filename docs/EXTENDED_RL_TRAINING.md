# CrisisVerse AI — Extended RL Training (Phase 7D)

- **Primary Candidate:** `MaskablePPO` (`maskable-ppo-v1`) trained via `.github/workflows/rl-training.yml` on GitHub Actions CPU runners (`torch==2.5.1+cpu`, `stable-baselines3==2.6.0`, `sb3-contrib==2.6.0`).
- **Curriculum Enhancements:** `CurriculumScheduler` adds `upward_probe_probability=0.15` (exposing policies to `current_level + 1` road closures/disruptions before formal promotion) and `mixed_sampling_probability=0.20` to prevent catastrophic forgetting.
- **Seed Partitions:** `TRAIN_SEEDS` (`1000..1199`), `VALIDATION_SEEDS` (`2000..2049`), `EVAL_SEEDS` (`3000..3049`), historical `FINAL_HOLDOUT_SEEDS` (`4000..4049`), and untouched `PHASE7D_HOLDOUT_SEEDS` (`5000..5049`).
- **Masked DQN Prototype:** `app/training/masked_dqn_trainer.py` applies `action_masks` during exploration, greedy selection, and next-state Q-target calculation (`0` invalid actions).
