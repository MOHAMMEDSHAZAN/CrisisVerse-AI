# Phase 9 Advanced AI Architecture (9A–9E)

## 1. Phase 9A — Graph Neural Network Intelligence (`ai-engine/app/gnn/`)
- **`GraphObservationV2` / `GraphActionV2`:** Variable-size directed graph contract supporting 12-node Arena, 36-node Fictional City, and 42-node Bengaluru Indiranagar–Ulsoor (`bengaluru-indiranagar-v1`).
- **`LightweightMessagePassingGNN` (`gnn-edge-sage-v1`):** 2-layer edge-aware GraphSAGE-style message passing with pointer action scoring. Strictly invariant to node array ordering (verified via node-permutation tests).

## 2. Phase 9B — Multi-Agent Reinforcement Learning (`ai-engine/app/marl/`)
- **`MultiAgentCrisisEnv`:** Cooperative 5-role environment (`AMBULANCE_AGENT`, `FIRE_RESPONSE_AGENT`, `POLICE_AGENT`, `SAR_AGENT`, `COMMAND_COORDINATOR`) with simultaneous action submission, deterministic conflict resolution, action masks, and zero duplicate rescue/resource double-spend.
- **`CentralizedStrategicCoordinator`:** Deterministic cooperative baseline (`marl-centralized-coordinator-v1`).

## 3. Phase 9C — Predictive Disaster Intelligence (`ai-engine/app/forecasting/`)
- **`DisasterForecasterService`:** Compares `persistence-v1`, `moving-average-v1`, and `temporal-gru-v1` with calibrated `q10`–`q90` uncertainty intervals and non-leaking rolling MAE metrics. Explicitly labeled as an educational simulation forecast.

## 4. Phase 9D–9E — Autonomous Emergency Command & MLOps
- **`AutonomousEmergencyPlanner`:** Strategic → Tactical Beam → Execution hierarchy with dynamic replanning triggers (`ROAD_CLOSED`, `NEW_HIGH_URGENCY_TASK`, `FACILITY_CAPACITY_FULL`) and `HEURISTIC_STRATEGIC_PLANNER_V1` fallback.
- **Java Gateway (`Phase9AiController.java`) & Frontend (`AdvancedAiLabModal.tsx`):** Authenticated `/api/v1/ai/{gnn,marl,forecasts,command}/**` endpoints with deterministic Java fallbacks and interactive 4-tab Advanced AI Lab.
- **Active Production Policy:** `heuristic-urgency-dispatch-v1` remains the production default.
