# CrisisVerse AI — Autonomous Disaster Response Agents

## Agent Interface (`IDisasterResponseAgent`)
All autonomous agents (`simulation-engine/src/agents/disasterAgent.ts`) observe public `GameState` and issue validated `SimulationCommand`s through the exact same `executeCommand()` boundary as human players.

## Implemented Strategies
1. **Random Baseline (`RandomBaselineAgent`):** Seeded PRNG selection among valid, reachable unit-task pairs.
2. **Greedy Rescue (`GreedyRescueAgent`):** Iterative lowest immediate travel-cost assignment (`computeGreedyAllocation`).
3. **Hungarian Optimization (`HungarianOptimizationAgent`):** Exact $O(n^3)$ Kuhn-Munkres 1-to-1 cost minimization (`computeHungarianAllocation`).
4. **Strategic Heuristic (`StrategicHeuristicAgent`):** Combines priority-queue scheduling (`scheduleEmergencyTasks`), power/fire priority boosting, road reachability, and capacity-fit scoring.

> **Disclaimer:** These are deterministic algorithmic and heuristic agents, not trained neural networks or reinforcement learning models. The `IDisasterResponseAgent` interface is designed so future Python RL policies can plug in cleanly.
