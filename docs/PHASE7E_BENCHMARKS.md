# Phase 7E Benchmarks & Experimental Baselines

## Phase 7D Baseline Reference (Run `51911856412`)
Recovered from `training_metrics.csv` (`MaskablePPO`, `50,000` steps):
- `12,500` steps: `rolling_mean_reward=134.628`, `val_success=1.0`, `val_rescue=1.0`, `val_casualty=0.0`, `level=1`
- `25,000` steps: `rolling_mean_reward=142.084`, `val_success=1.0`, `val_rescue=1.0`, `val_casualty=0.0`, `level=2`
- `37,500` steps: `rolling_mean_reward=156.472`, `val_success=0.8`, `val_rescue=0.8425`, `val_casualty=0.1075`, `level=2`
- `50,000` steps: `rolling_mean_reward=168.95`, `val_success=1.0`, `val_rescue=0.8355`, `val_casualty=0.1645`, `level=2`

## Phase 7E Holdout Partition
- `PHASE7E_HOLDOUT_SEEDS = tuple(range(6000, 6050))` (50 seeds, strictly disjoint from `TRAIN_SEEDS`, `VALIDATION_SEEDS`, `EVAL_SEEDS`, `FINAL_HOLDOUT_SEEDS`, and `PHASE7D_HOLDOUT_SEEDS`).

## Controlled Phase 7E Experiment
A controlled `50,000`-step `MaskablePPO` run with linear LR decay, `ent_coef <= 0.005`, `eval_interval_steps = timesteps // 8`, and `best_val.zip` checkpoint evaluation is executed via GitHub Actions `rl-training.yml` after merging PR `#11`. Results will be appended here once the run completes.
