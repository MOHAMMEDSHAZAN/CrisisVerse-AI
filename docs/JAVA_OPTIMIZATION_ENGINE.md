# CrisisVerse AI — Java Optimization Engine (`com.crisisverse.optimization`)

## Architecture
Core algorithms are implemented in pure Java (`graph`, `routing`, `assignment`, `flow`, `scheduling`, `allocation`, `spatial`, `dependency`) with zero Spring Boot, HTTP, or JPA dependencies. Spring Boot services (`OptimizationOrchestrationService`, `OptimizationAdvisorService`) provide stateless orchestration, input validation, rate limiting, and bounded concurrency.

## Modules
- `graph`: `GraphNode`, `GraphEdge`, `WeightedGraph` (immutable snapshots, deterministic adjacency lists)
- `routing`: `BinaryMinHeap`, `DijkstraRouter`, `AStarRouter`, `GraphTraversalAnalyzer`, `DynamicRoutingService`
- `assignment`: `HungarianAssigner` (O(n^3) Kuhn-Munkres + Greedy baseline)
- `flow`: `DinicMaxFlowSolver` (level graph + blocking flow + min-cut extraction)
- `allocation`: `KnapsackSupplyAllocator` (O(nW) 0/1 Knapsack DP + Greedy baseline)
- `scheduling`: `EmergencyTaskScheduler` (priority queue + wait-time aging)
- `dependency`: `InfrastructureDependencyAnalyzer` (Kahn's topological sort + cycle detection + failure propagation)
- `spatial`: `KdTree2D` (k-NN + radius search + brute-force baseline)
- `advisor`: `OptimizationAdvisorService` (rule-based algorithmic advisor, not a trained ML model)
