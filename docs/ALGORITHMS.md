# CrisisVerse AI — Algorithms & Data Structures

## 1. Graph Routing (`simulation-engine/src/routing/`)
- **Binary Min-Heap (`priorityQueue.ts`):** $O(\log V)$ `push` and `pop` used by Dijkstra, A*, and the Emergency Task Scheduler.
- **Dijkstra's Algorithm (`findShortestPath`):** $O((V + E) \log V)$ time, $O(V)$ space. Computes optimal weighted shortest paths excluding `blocked` edges.
- **A\* Search (`findAStarPath`):** $O((V + E) \log V)$ time, $O(V)$ space. Uses an admissible Euclidean distance heuristic $h(n) \le \text{actual cost}$, guaranteeing identical optimal path cost to Dijkstra while exploring fewer nodes.
- **BFS (`findReachableRegionBFS`):** $O(V + E)$ time, $O(V)$ space. Identifies all road nodes reachable from a given origin.
- **DFS (`findConnectedComponentsDFS`):** $O(V + E)$ time, $O(V)$ space. Identifies connected components and isolated neighborhoods after road closures.

## 2. Emergency Scheduling (`taskScheduler.ts`)
Uses `BinaryMinHeap` with documented rule-based priority formula:
$$\text{Score} = 2.0 \cdot \text{Risk} + 1.5 \cdot \text{Severity} + 0.6 \cdot \min(60, \text{WaitSec}) - 0.15 \cdot \text{TravelCost} + \text{ManualOverride}$$
The waiting-time term prevents indefinite starvation of lower-priority tasks.

## 3. Resource Allocation (`resourceAllocator.ts`)
- **Greedy Baseline:** $O(U \cdot T \log(U \cdot T))$ iterative lowest-cost pairing.
- **Hungarian Algorithm (Kuhn-Munkres):** $O(n^3)$ exact optimal 1-to-1 assignment on a padded square cost matrix ($n = \max(U, T)$) with sentinel costs for unreachable or incompatible pairs. Explicitly documented as a single-step 1-to-1 solver (not a multi-trip VRP solver).
