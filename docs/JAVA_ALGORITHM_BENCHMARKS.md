# CrisisVerse AI — Java Algorithm Benchmarks

> **Environment:** Windows host, Eclipse Temurin Java `21.0.13.1`, fixed seed `42`, `5` warmup iterations + `20` measured iterations via `System.nanoTime()` (`OptimizationBenchmarkTest`). Exported to `backend/target/benchmarks/java-benchmarks.csv`.

## Measured Results (Median & P95 Latency in ms)

| Benchmark | Scale | Median (ms) | P95 (ms) |
| :--- | :--- | :--- | :--- |
| Dijkstra (`BinaryMinHeap`) | 6×6 (`36V, 60E`) | `0.2660` | `0.4127` |
| Dijkstra (`JDK PriorityQueue`) | 6×6 (`36V, 60E`) | `0.2723` | `0.5413` |
| A* Search (Euclidean) | 6×6 (`36V, 60E`) | `0.2381` | `0.3437` |
| Dijkstra (`BinaryMinHeap`) | 100×100 (`10000V, 19800E`) | `31.9283` | `44.5060` |
| Dijkstra (`JDK PriorityQueue`) | 100×100 (`10000V, 19800E`) | `24.3887` | `28.8526` |
| A* Search (Euclidean) | 100×100 (`10000V, 19800E`) | `39.9805` | `55.6320` |
| BFS Reachability | 100×100 (`10000V, 19800E`) | `11.1234` | `13.9275` |
| Iterative DFS Traversal | 100×100 (`10000V, 19800E`) | `7.4514` | `9.0741` |
| Hungarian `O(n^3)` | `50×50` | `0.6643` | `1.0944` |
| Greedy Assignment | `50×50` | `3.1500` | `4.0121` |
| Dinic Max Flow | `200V, 394E` | `1.9828` | `2.3207` |
| 0/1 Knapsack DP | `100 items, cap=500` | `0.6676` | `0.8825` |
| K-D Tree 5-NN | `2,000 facilities` | `0.0912` | `0.2770` |
| Brute-Force 5-NN | `2,000 facilities` | `2.4257` | `2.9605` |

*Observations:* `JDK PriorityQueue` (backed by raw `Object[]`) outperformed our `ArrayList`-backed `BinaryMinHeap` at `10,000` nodes (`24.39 ms` vs `31.93 ms`). K-D Tree delivered a ~26.6× median speedup over brute-force 5-NN (`0.0912 ms` vs `2.4257 ms`).
