# CrisisVerse AI — RL Environment Architecture (Phase 7B)

- **Environment ID:** `CrisisVerse-DisasterResponse-v0`
- **Version:** `1.0.0` (Gymnasium `1.0.0`, Python `3.12` CI / `3.13.7` local)
- **Topology:** Headless, in-memory MDP simulation under `ai-engine/app/environments/` and `ai-engine/app/simulation/`. Zero per-step HTTP, Java, or PostgreSQL calls.
- **Core Modules:**
  - `crisisverse_env.py`: `CrisisVerseEnv(gymnasium.Env)` implementing `reset`, `step`, `render`, `close`, `action_masks`.
  - `observation_space.py`: Bounded `Dict` observation space with entity padding and masks.
  - `action_space.py` & `action_codec.py`: `Discrete(79)` action space with deterministic command encoding/decoding and boolean `action_masks()`.
  - `reward_engine.py`: Explicit 8-term reward breakdown with anti-farming penalties.
  - `termination.py`: Strict separation of `terminated` (win/loss) vs `truncated` (step horizon).
  - `scenario_generator.py`: Seeded generation for all 5 campaign scenarios and disjoint `TRAIN_SEEDS` / `VALIDATION_SEEDS` / `EVAL_SEEDS`.
