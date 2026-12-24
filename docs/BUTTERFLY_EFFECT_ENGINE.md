# CrisisVerse AI — Butterfly Effect Engine

## Architecture
The **Butterfly Effect Engine** (`simulation-engine/src/causal/butterflyEffectEngine.ts`) models causal chains as a deterministic **Directed Acyclic Graph (DAG)** of `CausalEvent` nodes.

Each `CausalEvent` records:
- `id`: Unique monotonic identifier (`ce-1`, `ce-2`, ...)
- `timestampSec`: Simulation clock timestamp
- `category`: `DISASTER_ONSET`, `ROAD_CLOSURE`, `BUILDING_DAMAGE`, `INFRASTRUCTURE_FAILURE`, `INFRASTRUCTURE_RESTORED`, `FIRE_SPREAD`, `FIRE_SUPPRESSED`, `PLAYER_DISPATCH`, `PLAYER_OVERRIDE`, `ROUTE_REROUTED`, `RESCUE_COMPLETED`, `CASUALTY`, `MISSION_OUTCOME`
- `parentEventIds`: Validated ancestor event IDs (prevents self-loops and circular dependencies)
- `origin`: `'PLAYER'` or `'SIMULATION'`
- `stateChanges`: Concrete state deltas

## Graph Queries
- **Upstream Causes (`getCauses(eventId)`):** BFS traversal over `parentEventIds` to explain *why* an event occurred.
- **Downstream Consequences (`getConsequences(eventId)`):** BFS traversal over `childrenMap` to trace *what* a player decision or hazard triggered.

> **Disclaimer:** Causal links represent implemented simulation rules and state transitions, not proven real-world causal inference.
