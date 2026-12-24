# CrisisVerse AI — Java Optimization Frontend Integration

- **Typed Client & Adapters:** `optimizationApiClient.ts` connects all 11 `/api/v1/optimization/**` endpoints; `optimizationAdapter.ts` converts `GameState` into minimal `GraphPayloadDto` and matrix DTOs with `graphVersion` staleness checks.
- **Explicit Source Labeling:** Every result is tagged as `JAVA BACKEND`, `LOCAL TYPESCRIPT`, or `LOCAL HEURISTIC`.
- **Player Confirmation:** `JavaTacticalPanel.tsx` displays algorithmic recommendations in `TacticalHud.tsx` and requires explicit player confirmation before dispatching units through `applyAllocationPlan`.
- **Algorithm Lab (`AlgorithmLabModal.tsx`):** `JavaOptimizationLabSection.tsx` runs live Dijkstra vs A*, Hungarian vs Greedy, Dinic Max Flow, 0/1 Knapsack DP, and 2D K-D Tree on the Java 21 backend alongside local TS playback.
