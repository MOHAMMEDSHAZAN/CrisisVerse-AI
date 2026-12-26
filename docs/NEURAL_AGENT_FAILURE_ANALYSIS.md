# CrisisVerse AI — Neural Agent Failure Analysis (Phase 7C -> 7D)

Based on actual Phase 7C pilot run [`51827849279`](https://github.com/MOHAMMEDSHAZAN/CrisisVerse-AI/actions/runs/51827849279) (`12,000` steps/algorithm):

1. **Maskable PPO Level 4 Generalization Gap (`38.27%` rescue, `50%` success on `FINAL_HOLDOUT_SEEDS`):**
   - **Root Cause:** In `12,000` steps with `eval_interval_steps=3000`, `CurriculumScheduler` only promoted `L1 -> L2` and never exposed the policy to `L3..L5` (road closures, facility capacity degradation, cascading hazards).
   - **Phase 7D Remediation:** Added `upward_probe_probability=0.15` to `CurriculumScheduler`, increased validation frequency (`eval_interval_steps`), and configured bounded `50,000`-step extended training across multiple seeds.
2. **Standard DQN WAIT Collapse (`0.0%` rescue, `0.0%` invalid actions):**
   - **Root Cause:** Over `79` unmasked actions, uniform exploration hits illegal dispatches (`-2.5` penalty) ~`78%` of the time, making `WAIT` (`78`, `-0.08` delay) the highest-value Q-target early in replay buffer fill (`learning_starts=1000`).
   - **Phase 7D Remediation:** Retained standard DQN as an unmasked baseline and implemented an explicit masked Q-learning prototype (`MaskedDqnAgent` / `masked_dqn_trainer.py`) applying `action_masks` to exploration, greedy selection, and next-state targets.
3. **Standard PPO Invalid Actions (`96.49%` on Level 2):**
   - **Root Cause:** Dynamically changing action legality across `79` discrete actions cannot be reliably suppressed by unmasked softmax policy gradients within short CPU budgets.
