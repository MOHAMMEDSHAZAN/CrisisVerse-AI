# CrisisVerse AI — Python FastAPI AI Engine (Phase 7A)

**Stack:** Python 3.12+, FastAPI, Uvicorn, Pydantic v2, NumPy, CPU-only PyTorch, Ruff, Pytest, HTTPX

## Important Scope Notice
Phase 7A provides the **service foundation, contracts, action-space masking, CPU PyTorch smoke verification, and deterministic heuristic baseline agent** (`recommendationType: "HEURISTIC_BASELINE"`, `isTrainedModel: false`). Trained reinforcement learning models are deferred to future phases.

## Endpoints
- `GET /api/v1/health`
- `GET /api/v1/readiness`
- `GET /api/v1/models`
- `POST /api/v1/observations/validate`
- `POST /api/v1/actions/recommend`

## Local Testing
```bash
cd ai-engine
ruff check app tests
pytest -q
```
