# CrisisVerse AI — RL Training Results (Phase 7C)

## 1. CI Smoke Training (`ai-engine-ci`, Run `51825557047`)
- **Algorithm:** `MaskablePPO` (`maskable-ppo-v1`), `1,024` timesteps, `seed=1001`, `114,896` trainable parameters, `1.84 s` duration on 4-vCPU Linux.
- **Final Validation (Level 1, `VALIDATION_SEEDS`):** `mean_reward=131.121`, `mission_success_rate=1.0`, `rescue_rate=1.0`, `casualty_rate=0.0`, `invalid_action_rate=0.0`.
- **Status:** `SMOKE_TRAINED` (smoke training verifies pipeline & gradient updates, not converged pilot performance).

## 2. Pilot Training Workflow
- Dedicated `workflow_dispatch` pipeline `.github/workflows/rl-training.yml` executes bounded pilot training (`25,000` steps, up to `100,000` cap) for `MaskablePPO`, `PPO`, and `DQN` on demand.
