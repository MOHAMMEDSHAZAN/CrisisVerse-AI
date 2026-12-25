# CrisisVerse AI — Training Simulation Assumptions & Parity Report

## 1. Intentional Simplifications (Python RL Env vs TypeScript Gameplay Engine)
- **Road Graph:** Python RL uses a fixed `12`-node weighted synthetic graph (`SYNTHETIC_ROAD_EDGES`) for fast in-memory Dijkstra routing (`< 1 ms`), whereas TypeScript `LocalSimulationEngine` uses a `6x6` (`36`-node) Bengaluru-inspired procedural city with 3D coordinates.
- **Timestep & Rendering:** Python runs headless discrete steps (`dt = 5.0 s`, `max_steps = 120`) with no Three.js/browser dependency.
- **All Scenarios Synthetic:** All 5 scenarios (`operation-rising-waters`, `faultline-protocol`, `ember-cascade`, `blackout-protocol`, `chain-reaction`) are synthetic educational models; no real Bengaluru GIS data is imported.

## 2. Cross-Language Parity Verification
- Shared fixture: `ai-engine/tests/fixtures/cross_language_parity_fixture.json`.
- Verified in Python (`test_cross_language_parity_fixture` in `tests/evaluation/test_curriculum_and_evaluation.py`) and TypeScript (`frontend/src/test/phase7bParity.test.ts` via Vitest):
  - Shortest path `0 -> 3` open (`32.0`) and blocked `(0,1)` reroute (`49.0`) in Python.
  - Matching scenario ID (`operation-rising-waters`), vehicle/shelter presence, and deterministic Bengaluru city routing in TypeScript.
- Full tick-by-tick parity between the 3D TypeScript engine and the simplified 12-node RL MDP is intentionally not claimed; TypeScript remains authoritative for gameplay.
