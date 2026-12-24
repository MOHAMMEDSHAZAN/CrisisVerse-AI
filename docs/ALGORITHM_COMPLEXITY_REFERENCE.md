# CrisisVerse AI — Algorithm Complexity & Interview Reference

| Algorithm | Time Complexity | Space Complexity |
| :--- | :--- | :--- |
| `BinaryMinHeap` | `O(log n)` insert/extract, `O(1)` peek | `O(n)` |
| `DijkstraRouter` | `O((V + E) log V)` | `O(V + E)` (lazy duplicate heap entries) |
| `AStarRouter` | `O((V + E) log V)` | `O(V + E)` (lazy duplicate heap entries) |
| `GraphTraversalAnalyzer` (BFS / DFS) | `O(V + E)` | `O(V)` |
| `HungarianAssigner` | `O(n^3)` (`n = max(V, T)`) | `O(n^2)` |
| `DinicMaxFlowSolver` | `O(V^2 * E)` general, `O(E * sqrt(V))` unit | `O(V + E)` |
| `KnapsackSupplyAllocator` | `O(n * W)` pseudo-polynomial | `O(n * W)` |
| `EmergencyTaskScheduler` | `O(T log T)` | `O(T)` |
| `InfrastructureDependencyAnalyzer` | `O(V + E)` | `O(V + E)` |
| `KdTree2D` | `O(N log N)` build; `O(log N)` avg / `O(N)` worst query | `O(N)` |

## Interview Questions
1. **Why fall back to `h = 0` in A\* when `effectiveCost < euclideanDistance`?** Because an inadmissible heuristic can cause A\* to settle a suboptimal path early; falling back to Dijkstra (`h = 0`) preserves optimality.
2. **Why does Dinic's algorithm extract the min-cut via residual BFS?** After blocking flows saturate, any vertex reachable from `S` in the residual graph has residual capacity from `S`, so all forward edges crossing from reachable `S` to unreachable `V \ S` are saturated bottlenecks whose capacity sum equals `maxFlow`.
3. **Why lock `player_profiles` for storage quotas instead of `optimization`?** Optimization endpoints are stateless and bounded by a `Semaphore` and per-user rate limit rather than DB storage.
