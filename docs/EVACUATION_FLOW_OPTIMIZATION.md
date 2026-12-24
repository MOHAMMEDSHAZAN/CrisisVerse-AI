# CrisisVerse AI — Evacuation Flow Optimization (`DinicMaxFlowSolver`)

## Model
- Models stranded civilian demand (`superSource -> location`), road capacities, and shelter/hospital capacities (`facility -> superSink`).
- Uses Dinic's algorithm: BFS level graph + DFS blocking flow with forward/reverse residual edges (`O(V^2 * E)` general, `O(E * sqrt(V))` on unit networks).
- Extracts the **minimum cut** (source-side reachable nodes `S` and saturated edges from `S` to `V \ S`) as evacuation bottlenecks.
- **Educational Limitation:** Static capacity flow over a single horizon; not a scientifically validated evacuation-time prediction.
