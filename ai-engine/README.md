# CrisisVerse AI — Python FastAPI & Gymnasium AI Engine

Headless Gymnasium RL environment (`CrisisVerse-DisasterResponse-v0`) and FastAPI inference gateway (`port 8090`, internal `data_net` only).

## Endpoints
- `GET /api/v1/health` — Liveness probe
- `GET /api/v1/readiness` — NumPy + CPU-only PyTorch smoke check
- `GET /api/v1/models` — Active heuristic baseline metadata (`isTrainedRl: false`)
- `GET /api/v1/environments` — Registered Gymnasium environment metadata (`TRAINING ENVIRONMENT READY`)
- `POST /api/v1/observations/validate` — Pydantic `ObservationStateV1` validation & NumPy feature summary
- `POST /api/v1/actions/recommend` — Deterministic heuristic baseline recommendation

## Local Commands
```bash
cd ai-engine
python -m ruff check app tests scripts
python -m pytest -q
python scripts/check_environment.py
python scripts/run_baselines.py --episodes-per-scenario 4 --output-dir artifacts/rl
python scripts/benchmark_environment.py --steps 500 --output artifacts/rl/environment_benchmarks.json
```
