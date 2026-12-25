# CrisisVerse AI — Gymnasium Integration

- **Registration:** `register_crisisverse_env()` registers `CrisisVerse-DisasterResponse-v0` (`entry_point="app.environments.crisisverse_env:CrisisVerseEnv"`).
- **API Compliance:** Verified via `gymnasium.utils.env_checker.check_env` on both `CrisisVerseEnv()` and `gym.make("CrisisVerse-DisasterResponse-v0")` (`GYMNASIUM_ENV_CHECK_OK`).
- **Vectorization:** Verified with `gymnasium.vector.SyncVectorEnv` (3-env and 4-env parallel stepping). `info["reward_breakdown"]` always returns a uniform `dict[str, float]` on both `reset()` and `step()` so `SyncVectorEnv` auto-batching never encounters `None`/dict type mismatches.
- **FastAPI Metadata:** `GET /api/v1/environments` and `GET /api/v1/environments/CrisisVerse-DisasterResponse-v0` expose schema versions, action-space size (`79`), scenarios, difficulty levels, and `statusLabel: "TRAINING ENVIRONMENT READY"` (`trainedRlModelsAvailable: false`).
