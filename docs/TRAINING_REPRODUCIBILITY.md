# CrisisVerse AI — Training Reproducibility

- **Seeds:** `set_global_seeds(seed)` sets Python `random`, `numpy.random`, `torch.manual_seed`, and SB3 `seed=seed`.
- **Split Isolation:** `TRAIN_SEEDS` (`1000..1199`), `VALIDATION_SEEDS` (`2000..2049`), `EVAL_SEEDS` (`3000..3049`), `FINAL_HOLDOUT_SEEDS` (`4000..4049`).
- **Recorded Environment Metadata (`51825557047`):** Python `3.12.16`, PyTorch `2.5.1+cpu`, SB3 `2.6.0`, `sb3-contrib 2.6.0`, Gymnasium `1.0.0`, NumPy `2.2.1`, `Linux-7.0.0-1024-azure-x86_64`, `4` CPUs.
- **Note:** Bitwise reproducibility across different CPU architectures/library versions is not claimed.
