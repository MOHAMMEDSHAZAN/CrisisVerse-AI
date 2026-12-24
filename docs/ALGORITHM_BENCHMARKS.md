# CrisisVerse AI — Algorithm Benchmarks

Measured locally using `frontend/src/services/benchmark.test.ts` (Vitest / Node.js `v24.14.1` on Windows, `performance.now()`, 100 iterations per algorithm).

## Results

| Graph Size | Algorithm | Total (100 runs) | Average per Call |
| :--- | :--- | ---: | ---: |
| 6×6 City Grid (36 nodes) | Dijkstra (`BinaryMinHeap`) | 11.30 ms | 0.1130 ms |
| 6×6 City Grid (36 nodes) | A* (Euclidean Heuristic) | 9.81 ms | 0.0981 ms |
| 6×6 City Grid (36 nodes) | BFS Reachability | 4.09 ms | 0.0409 ms |
| 6×6 City Grid (36 nodes) | DFS Components | 4.47 ms | 0.0447 ms |
| 20×20 Synthetic Grid (400 nodes) | Dijkstra (`BinaryMinHeap`) | 98.95 ms | 0.9895 ms |
| 20×20 Synthetic Grid (400 nodes) | A* (Euclidean Heuristic) | 110.68 ms | 1.1068 ms |
| 20×20 Synthetic Grid (400 nodes) | BFS Reachability | 30.55 ms | 0.3055 ms |
| 20×20 Synthetic Grid (400 nodes) | DFS Components | 43.22 ms | 0.4322 ms |

## Observations & Limitations
- On a uniform-cost 20×20 grid from `(0,0)` to `(19,19)`, A* and Dijkstra explore nearly the same region (since the goal is in the opposite corner), and A*'s per-node `Math.hypot` heuristic computation adds minor overhead compared to Dijkstra's zero-heuristic push. On graphs with directional obstacles or mid-grid targets, A* explores fewer nodes.
- All results are hardware-dependent and measured in single-threaded JS without JIT warm-up isolation beyond 100-iteration averaging.
