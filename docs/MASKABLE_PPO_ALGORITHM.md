# CrisisVerse AI — Maskable PPO Algorithm (`maskable-ppo-v1`)

- **Implementation:** `ai-engine/app/training/maskable_ppo_trainer.py` (`sb3_contrib.MaskablePPO`, `MultiInputPolicy`).
- **Primary Candidate Rationale:** `CrisisVerse-DisasterResponse-v0` has `79` discrete actions whose legality changes every step (vehicle availability, road closures, facility capacity, onboard cargo). `ActionMasker` zeroes invalid logits before softmax sampling during training, deterministic prediction, and evaluation.
- **Mask Consistency:** Always evaluated via `evaluate_trained_agent(..., use_action_masks=True)` and `evaluate_policy_on_validation(..., use_action_masks=True)` (`0.0%` invalid-action rate).
