# CrisisVerse AI — Model Registry (`ModelRegistry`)

- **Implementation:** `ai-engine/app/models/model_registry.py` + `model_metadata.py`.
- **Lifecycle States:** `UNTRAINED` -> `SMOKE_TRAINED` | `PILOT_TRAINED` -> `EVALUATED` -> `REJECTED` | `APPROVED_FOR_EXPERIMENTAL_USE`.
- **Guardrails:** Direct transition `SMOKE_TRAINED -> APPROVED_FOR_EXPERIMENTAL_USE` raises `ValueError`. All models carry SHA-256 checksums, artifact sizes, training seeds, and known limitations.
