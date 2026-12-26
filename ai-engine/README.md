# CrisisVerse AI — Python FastAPI & Deep RL AI Engine

Headless Gymnasium RL environment (`CrisisVerse-DisasterResponse-v0`), FastAPI inference gateway (`port 8090`), and SB3/PyTorch CPU training pipeline.

## Dependency Separation
- `requirements.txt` — Lightweight production FastAPI inference + Gymnasium environment.
- `requirements-train.txt` — Training-only dependencies (`stable-baselines3==2.6.0`, `sb3-contrib==2.6.0`, `tensorboard==2.18.0`).

## Training & Evaluation Commands
```bash
cd ai-engine
python -m ruff check app tests scripts
python -m pytest -q
python scripts/train_maskable_ppo.py --mode smoke --timesteps 1024 --output-dir artifacts/rl/maskable_ppo
python scripts/train_ppo.py --mode smoke --timesteps 1024 --output-dir artifacts/rl/ppo
python scripts/train_dqn.py --mode smoke --timesteps 1024 --output-dir artifacts/rl/dqn
python scripts/evaluate_models.py --artifacts-root artifacts/rl --episodes-per-scenario 4
python scripts/benchmark_inference.py --checkpoint artifacts/rl/maskable_ppo/checkpoints/best_val.zip
```

## Phase 7E Explainability & MLOps Endpoints
- `POST /api/v1/explanations/decision` — Deterministic explanation + top-5 ranked valid actions + feature attributions.
- `POST /api/v1/explanations/attribution` — Action-masked grouped feature ablation.
- `POST /api/v1/explanations/compare` — Side-by-side policy comparison with explicit domain compatibility guard.
- `POST /api/v1/counterfactuals/evaluate` — Isolated 12-node MDP counterfactual rollouts (up to 25 steps).
- `GET /api/v1/models/{model_id}/card` & `/evaluation` — Model card & evaluation lifecycle metadata.
- `GET /api/v1/monitoring/summary` — Live AI latency, request source, and fallback telemetry.
