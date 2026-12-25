# CrisisVerse AI — Model Checkpoints, Registry & Reproducibility

- **Checkpoints (`CheckpointManager`):** Saves `best_val.zip`, `final.zip`, and bounded periodic `step_*.zip` (`max_keep=3`) alongside `.meta.json` containing SHA-256 digest, `env_version`, `obs_schema_version`, `action_space_size`, and `reward_config_version`.
- **Integrity Verification (`load_verified_model`):** Recomputes SHA-256 and validates schema versions before loading; corrupted or mismatched checkpoints raise `ValueError`.
- **Model Registry (`ModelRegistry`):** Tracks lifecycle states `UNTRAINED -> SMOKE_TRAINED / PILOT_TRAINED -> EVALUATED -> REJECTED / APPROVED_FOR_EXPERIMENTAL_USE`. Smoke-trained models are blocked from direct approval (`ValueError`).
- **Reproducibility (`reproducibility.py`):** Sets Python, NumPy, and PyTorch seeds and logs Git commit, Python, PyTorch, SB3, Gymnasium, NumPy, OS, and CPU count.
