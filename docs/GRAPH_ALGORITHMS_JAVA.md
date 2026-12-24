# CrisisVerse AI — Java Graph Algorithms & Data Structures

## Weighted Graph (`WeightedGraph`)
- Immutable snapshot backed by sorted `LinkedHashMap` adjacency lists (`O(V + E)` memory).
- Edge cost formula: `distance * floodPenalty * damagePenalty * congestionMultiplier`, matching `roadRouter.ts` when `structuralDamage == 0`.
- Rejects negative/non-finite weights, duplicate IDs, missing endpoints, and graphs exceeding configured limits.

## Binary Min-Heap (`BinaryMinHeap<T>`)
- Generic array-backed binary heap (`O(log n)` insert/extractMin, `O(1)` peek). Uses lazy duplicate entries with settled-set checks in Dijkstra/A*.

## Routing & Traversal
- **Dijkstra (`DijkstraRouter`):** `O((V + E) log V)` time, `O(V)` space, deterministic `(cost, nodeId)` tie-breaking.
- **A\* (`AStarRouter`):** `O((V + E) log V)` time, `O(V)` space. Uses Euclidean distance `hypot(dx, dy)` only when `WeightedGraph.isEuclideanAdmissible()` holds; otherwise falls back to `0.0` so optimality is guaranteed.
- **BFS & Iterative DFS (`GraphTraversalAnalyzer`):** `O(V + E)` time, `O(V)` space, iterative `ArrayDeque` to prevent stack overflow on 10,000+ node graphs.
