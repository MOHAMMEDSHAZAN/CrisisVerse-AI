# CrisisVerse AI — Final AI Evaluation Report

**Version:** 1.0.0

## 1. Production Policy vs Experimental Research Models

CrisisVerse AI enforces strict honesty between **production-active** policies and **experimental** neural models:

1. **Active Production Policy (`heuristic-urgency-dispatch-v1`)**
   - Deterministic, explainable urgency-weighted dispatch policy backed by Java DSA optimization (`PriorityQueue`, Dijkstra/A* hazard-aware routing, `ResourceAllocator`, `TaskScheduler`) and Python FastAPI `/api/v1/recommend` with circuit-breaker fallback.
   - **Why it remains default:** Verified 100% rescue on Level 2 (`Greedy Rescue` baseline) and 89.80% rescue on Level 4 (`Strategic Heuristic` baseline), outperforming under-trained RL checkpoints on complex multi-disaster holdout scenarios.

2. **Reinforcement Learning Pipeline (`CrisisVerse-DisasterResponse-v0`)**
   - Gymnasium 1.0.0 environment with `Dict` observation space, `Discrete(79)` action space, dynamic Boolean action masks, 5 synthetic disaster scenarios, 5 curriculum difficulty levels, and `SyncVectorEnv` support.
   - **Observed Pilot MaskablePPO (12,000 steps):** Level 2 mean reward `145.886` (`100%` success, `92.99%` rescue, `0%` invalid masked actions); Level 4 holdout `38.27%` rescue (`50%` success).
   - **Observed Extended MaskablePPO (50,000 steps):** Experienced curriculum/forgetting regression (`87.000` Level 2 reward, `16.63%` Level 4 holdout rescue), documented transparently in Phase 7E so heuristic fallback remains authoritative until a neural policy beats the acceptance gate.

3. **Phase 9 Experimental Modules**
   - `GraphEncoder` (GNN spatial message passing), `MARL` (`multi_agent_env.py` + `marl_agents.py`), `DisasterForecaster` (GRU temporal forecasting), `AutonomousPlanner`, and `XAI` attribution endpoints (`Phase9AiController.java`).
   - Verified via `pytest` (`test_phase9_advanced_ai.py`) and CI smoke runs; gated behind experimental mode flags.
