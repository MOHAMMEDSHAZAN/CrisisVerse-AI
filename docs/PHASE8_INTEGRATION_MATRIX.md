# Phase 8 Cross-Phase Integration Matrix

| Link | Contract / Verification | Status |
|---|---|---|
| **8A → 8B** | Shared `bengaluru-indiranagar-v1` IDs, `wgs84ToLocal3D` projection, instanced buildings & MapLibre GeoJSON | PASS |
| **8A → 8C** | Hazard zones & road closures reference validated `blr-n-*` and `blr-seg-*` IDs | PASS |
| **8A → 8D** | `WeightedGraph` & `bengaluruRouter.ts` consume validated `blr-graph-v1` topology; stale graph versions return `409 Conflict` | PASS |
| **8C → 8D** | Dynamic road closures trigger automatic rerouting (`REROUTE` events) and detour generation | PASS |
| **8B → 8E** | Rendered vehicle positions & building selection derive from authoritative `BengaluruSimState` | PASS |
| **8D → 8E** | Live Dijkstra/A*/Bi-A* table, Hungarian dispatch, and Dinic max-flow evacuation integrated into gameplay & APIs | PASS |
| **AI → 8E** | `heuristic-urgency-dispatch-v1` active; 12-node neural RL policies explicitly blocked from 3D Bengaluru city | PASS |
