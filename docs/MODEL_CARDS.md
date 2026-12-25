# CrisisVerse AI — Model Cards (Phase 7C)

## `maskable-ppo-v1` (`1.0.0`)
- **Algorithm:** `sb3_contrib.MaskablePPO` (`MultiInputPolicy` + `CrisisVerseDictExtractor`, `114,896` trainable params).
- **Intended Use:** Offline experimental evaluation on `CrisisVerse-DisasterResponse-v0`. Not approved for live competitive gameplay.
- **Known Limitations:** Trained on simplified 12-node synthetic MDP; smoke-trained (`1,024` steps) in PR CI; requires `action_masks` at inference time.

## `ppo-unmasked-v1` & `dqn-unmasked-v1` (`1.0.0`)
- **Algorithms:** Unmasked `stable_baselines3.PPO` and `DQN` baselines.
- **Known Limitations:** No logit masking; invalid actions are rejected by the environment (`-2.5` penalty).
