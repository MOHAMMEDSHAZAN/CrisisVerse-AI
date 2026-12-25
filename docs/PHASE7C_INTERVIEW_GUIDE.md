# CrisisVerse AI — Phase 7C Interview Guide

- **PPO Clipping & GAE:** Clipped surrogate objective `min(r_t * A_t, clip(r_t, 1-eps, 1+eps) * A_t)` prevents destructive policy updates; GAE(`lambda=0.95`) trades bias vs variance in advantage estimation.
- **Action Masking:** Replaces logits of illegal actions with `-inf` prior to softmax (`MaskablePPO`), guaranteeing zero probability mass on invalid actions and preserving valid probability normalization.
- **DQN & Target Networks:** Off-policy Bellman updates `r + gamma * max_a' Q_target(s', a')` stabilized via experience replay (`20,000` transitions) and periodic target network sync.
- **Curriculum Learning & Forgetting:** Validation-gated progression (`L1 -> L5`) with `20%` mixed-difficulty replay prevents catastrophic forgetting of foundational rescue skills.
- **Train / Val / Eval / Holdout Separation:** `TRAIN_SEEDS` (`1000..1199`), `VALIDATION_SEEDS` (`2000..2049`), `EVAL_SEEDS` (`3000..3049`), and `FINAL_HOLDOUT_SEEDS` (`4000..4049`) ensure unbiased generalization measurement.
