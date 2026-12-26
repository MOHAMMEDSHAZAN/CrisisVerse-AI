# Model Deployment Lifecycle & Governance (`ModelRegistry`)

## Lifecycle States (`model_metadata.py`, `model_registry.py`)
Models progress through a strict, auditable lifecycle:
- `EXPERIMENTAL`: Initial unverified or research-only candidate (12-node MDP scope).
- `TRAINED`: Training run completed with verified artifact SHA-256 checksum.
- `EVALUATED`: Evaluated on held-out seeds (`PHASE7E_HOLDOUT_SEEDS` `6000..6049`) with recorded metrics.
- `REJECTED`: Failed acceptance criteria (e.g., lower rescue rate than heuristic baseline).
- `APPROVED_FOR_EXPERIMENTAL_USE`: Passed isolated 12-node benchmark gates; eligible for lab comparison only.
- `ACTIVE`: Currently serving production recommendations (currently `heuristic-urgency-dispatch-v1`).
- `RETIRED`: Superseded or rolled back.

## Rollback & Model Cards
- `ModelRegistry.rollback(model_id)` demotes the current active model to `RETIRED` and restores the target prior model to `ACTIVE`.
- Model cards and evaluation summaries are exposed via:
  - `GET /api/v1/models/{model_id}/card`
  - `GET /api/v1/models/{model_id}/evaluation`
