# Neural Policy Failure Analysis (Phase 7D -> Phase 7E)

## Context
During Phase 7D, an extended `MaskablePPO` run (`50,000` timesteps, GitHub Actions run `51911856412`, artifact SHA-256 `f6907a8457583e85af4e70c22b4803c5df5a67fe08bb264a2c2a6572222fbc3e`) showed lower final-checkpoint evaluation scores than the `12,000`-step Phase 7C pilot:
- Phase 7C Pilot (`12,000` steps): Level 2 reward `145.886`, Level 2 rescue `92.99%`, Level 4 holdout rescue `38.27%`.
- Phase 7D Extended (`50,000` steps, `final.zip`): Level 2 reward `87.000`, Level 2 rescue `76.83%`, Level 4 holdout reward `-170.737`, Level 4 holdout rescue `16.63%`, `0%` invalid actions, curriculum final level `2`.

## Verified Root Causes from Phase 7D Artifacts (`training_metrics.csv`)
Inspecting the recovered `training_metrics.csv` from run `51911856412` revealed:
1. **`final.zip` vs `best_val.zip` Selection Bug**:
   - At `25,000` steps, `best_val.zip` achieved `val_success=1.0`, `val_rescue=1.0`, `val_casualty=0.0` at Level 2.
   - At `37,500` steps, `val_rescue` dropped to `0.8425` (`val_casualty=0.1075`).
   - At `50,000` steps, `val_rescue` was `0.8355` (`val_casualty=0.1645`).
   - `ai-engine/scripts/evaluate_models.py` loaded `final.zip` instead of `checkpoints/best_val.zip`, penalizing the evaluation with late-training policy drift.
2. **Coarse Validation Cadence (`timesteps // 4`)**:
   - `eval_interval_steps` defaulted to `50,000 // 4 = 12,500`, allowing only 4 curriculum advancement checks across the entire 50k run. Because curriculum advancement requires consecutive successful evaluations, the agent could not progress beyond Level 2 within 4 checks.
3. **Constant Learning Rate & Entropy Drift**:
   - Late-stage updates without learning-rate decay caused policy degradation after peaking around `25,000` steps.
4. **Unevaluated Holdout Partition**:
   - `PHASE7D_HOLDOUT_SEEDS` (`5000..5049`) was reserved in `scenario_generator.py` but never evaluated in the Phase 7D script.

## Phase 7E Remediation
- Updated `ai-engine/scripts/evaluate_models.py` to prefer `checkpoints/best_val.zip` over `final.zip`.
- Updated `ai-engine/app/training/maskable_ppo_trainer.py` to use a linear learning-rate schedule (`learningRate * max(0.15, progress)`), capped entropy coefficient (`ent_coef <= 0.005`), and finer validation cadence (`eval_interval_steps = max(512, timesteps // 8)`).
- Created a fresh, untouched `PHASE7E_HOLDOUT_SEEDS = tuple(range(6000, 6050))` partition in `scenario_generator.py` and `"holdout_7e"` in `scenario_sampler.py`.
