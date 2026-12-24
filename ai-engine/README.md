# CrisisVerse AI — AI & Optimization Engine

**Stack:** Python 3.11+, FastAPI, PyTorch, NumPy/SciPy, Pytest

## Status
Phase 1: Directory and architectural boundary prepared. Python virtual environment and FastAPI/PyTorch dependencies will be installed in Phase 4.

## Planned Structure
- `app/`
  - `main.py` — FastAPI entrypoint and health/inference endpoints
  - `models/` — PyTorch neural network models (risk forecasting, evacuation routing, resource allocation)
  - `optimization/` — Multi-objective optimization solvers (VRP, shelter assignment, triage)
  - `schemas/` — Pydantic request/response contracts aligned with `simulation-engine`
- `tests/` — Pytest unit and model validation suites
