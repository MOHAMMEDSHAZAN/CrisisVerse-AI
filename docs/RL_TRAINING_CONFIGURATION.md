# CrisisVerse AI — RL Training Configuration & Curriculum

- **Configs:** `ai-engine/configs/training/{smoke,pilot,extended}.json`, `configs/rewards/reward_v1_0_0.json`, `configs/evaluation/eval_v1.json`.
- **Curriculum Progression (`CurriculumScheduler`):**
  - Starts at Level `1`, samples `TRAIN_SEEDS` (`1000..1199`), mixes `20%` lower-difficulty episodes to prevent catastrophic forgetting.
  - Promotes `level -> level + 1` only after `2` consecutive `VALIDATION_SEEDS` (`2000..2049`) windows achieving `mission_success_rate >= 0.80` and `rescue_rate >= 0.85`.
  - `EVAL_SEEDS` (`3000..3049`) and `FINAL_HOLDOUT_SEEDS` (`4000..4049`) are never used for curriculum progression or checkpoint selection.
