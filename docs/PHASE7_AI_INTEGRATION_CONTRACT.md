# CrisisVerse AI — Phase 7 AI Integration Contract (Design Only)

**Status:** Architecture Contract Only (FastAPI, PyTorch, and RL training are **out of scope** for Phase 6G and deferred to Phase 7).

---

## 1. Integration Topology
- **React/TypeScript Simulation (`ISimulationEngine`, `IAIAdvisorClient`):** Deterministic fixed-timestep simulation produces `ObservationStateV1` and legal actions, or consumes tactical recommendations from Java Backend.
- **Java 21 Backend (`com.crisisverse.optimization` + `ai-bridge`):** Acts as authenticated gateway, enforces rate limits/timeouts (`<= 250 ms` inference budget), validates AI-proposed actions against deterministic constraints, and falls back to `TacticalAdvisor` / Java heuristics on timeout or `503`.
- **Python FastAPI + PyTorch Service (`ai-engine/`, future Phase 7):** Stateless inference endpoint `POST /ai/v1/infer` returning ranked actions + explainability metadata.

## 2. Versioned Contract (`v1`)
- **Input (`ObservationStateV1`):** `schemaVersion: "1.0"`, `missionId`, `tick`, `seed`, `hazards[]`, `units[]`, `shelters[]`, `roadGraphSummary`, `validActionMask[]`.
- **Output (`ActionRecommendationV1`):** `modelId`, `modelVersion`, `actionType`, `targetId`, `confidence` (`0..1`), `expectedRewardDelta`, `inferenceMs`, `explanation`.
- **Validation & Fallback:** Java backend rejects illegal/masked actions and falls back to deterministic heuristic advisor if inference exceeds `250 ms` or service is unavailable.
- **Reward & Episode Termination (RL Training):** Defined over civilians rescued, lives lost penalty, infrastructure preserved, and resource efficiency, terminating on mission win/loss or `maxTicks`.
