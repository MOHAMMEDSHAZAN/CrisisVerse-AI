# CrisisVerse AI — Neural Inference API & Artifact Security

- **Python FastAPI Endpoints:** `GET /api/v1/models/{modelId}`, `GET /api/v1/models/{modelId}/compatibility`, `POST /api/v1/inference/predict`, `POST /api/v1/inference/batch`.
- **Java Gateway Endpoints (`com.crisisverse.ai`):** `GET /api/v1/ai/models`, `POST /api/v1/ai/inference/predict`, `POST /api/v1/ai/championship/sessions`, `POST /api/v1/ai/championship/sessions/{id}/complete`, `GET /api/v1/ai/championship/sessions`.
- **Artifact Security (`NeuralInferenceService`):** Enforces a trusted model allowlist (`maskable-ppo-v1`, `ppo-unmasked-v1`, `dqn-unmasked-v1`), bounded LRU cache (`max_cache=2`), SHA-256 + schema verification before loading, and explicit `NEURAL_MODEL_UNAVAILABLE` fallback when no checkpoint is present on disk.
