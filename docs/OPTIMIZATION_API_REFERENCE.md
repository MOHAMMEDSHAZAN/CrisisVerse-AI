# CrisisVerse AI — Optimization REST API Reference

All `/api/v1/optimization/**` endpoints require Bearer JWT authentication.

| Method | Endpoint | Algorithm / Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/v1/optimization/route` | Dijkstra or A* weighted shortest path with version check |
| `POST` | `/api/v1/optimization/route/compare` | Side-by-side Dijkstra vs A* parity & explored-node comparison |
| `POST` | `/api/v1/optimization/graph/analyze` | BFS reachability, iterative DFS, connected components |
| `POST` | `/api/v1/optimization/assign` | Hungarian O(n^3) optimal 1-to-1 assignment + Greedy baseline |
| `POST` | `/api/v1/optimization/evacuation-flow` | Dinic max-flow + min-cut bottleneck extraction |
| `POST` | `/api/v1/optimization/supplies` | 0/1 Knapsack DP supply optimization + Greedy baseline |
| `POST` | `/api/v1/optimization/schedule` | Priority-queue emergency task scheduling with aging |
| `POST` | `/api/v1/optimization/dependencies` | Topological sort, cycle detection, and failure propagation |
| `POST` | `/api/v1/optimization/nearest-facilities` | 2D K-D Tree k-NN & radius search + brute-force check |
| `POST` | `/api/v1/optimization/recommendations` | Explainable rule-based algorithmic recommendations |
| `GET` | `/api/v1/optimization/algorithms` | Catalog of implemented algorithms and complexities |
