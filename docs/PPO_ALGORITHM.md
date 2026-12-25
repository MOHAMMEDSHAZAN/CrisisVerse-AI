# CrisisVerse AI — PPO Algorithm (`ppo-unmasked-v1`)

- **Implementation:** `ai-engine/app/training/ppo_trainer.py` (`stable_baselines3.PPO`, `MultiInputPolicy`).
- **Role:** Unmasked on-policy actor-critic baseline. Illegal actions selected by the policy are rejected by `CrisisVerseEnv` with `-2.5` `invalid_action_penalty` without mutating simulation state.
- **Default Hyperparameters (`pilot.json`):** `lr=0.0003`, `gamma=0.99`, `gae_lambda=0.95`, `n_steps=256`, `batch_size=128`, `n_epochs=6`, `clip_range=0.2`, `ent_coef=0.01`, `vf_coef=0.5`, `max_grad_norm=0.5`, `net_arch={"pi": [128, 128], "vf": [128, 128]}`.
