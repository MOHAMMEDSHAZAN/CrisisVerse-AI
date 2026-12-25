# CrisisVerse AI — Deep Reinforcement Learning Architecture (Phase 7C)

- **Headless Environment:** `CrisisVerse-DisasterResponse-v0` (`Dict` observation space, `Discrete(79)` action space, dynamic boolean `action_masks()`).
- **Neural Training Stack (Separate from Inference):** `ai-engine/requirements-train.txt` (`torch==2.5.1+cpu`, `stable-baselines3==2.4.1`, `sb3-contrib==2.4.1`, `tensorboard==2.18.0`), executed on GitHub Actions Linux CPU runners.
- **Algorithms:**
  1. `MaskablePPO` (`maskable-ppo-v1`) — **Primary Candidate** (`sb3-contrib`, integrates `ActionMasker` during training and `action_masks=` during evaluation/inference).
  2. `PPO` (`ppo-unmasked-v1`) — Unmasked actor-critic baseline.
  3. `DQN` (`dqn-unmasked-v1`) — Unmasked off-policy Q-learning baseline with bounded replay buffer.
- **MLOps Pipeline:** `CurriculumScheduler` (`TRAIN_SEEDS` 1000–1199, `VALIDATION_SEEDS` 2000–2049), `CheckpointManager` (SHA-256 + schema verification), `ModelRegistry` (explicit lifecycle states), and `FINAL_HOLDOUT_SEEDS` (4000–4049) generalization evaluation.
