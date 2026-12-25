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
python scripts/benchmark_inference.py --checkpoint artifacts/rl/maskable_ppo/checkpoints/final.zip
```
