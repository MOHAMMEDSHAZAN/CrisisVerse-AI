# Bengaluru 3D Digital Twin & Gameplay (Phase 8B–8E)

## Rendering Architecture (`BengaluruDigitalTwinCanvas.tsx`, `BengaluruMinimap.tsx`)
- **Three.js / R3F:** Uses `InstancedMesh` with `frustumCulled` for all 54 building extrusions, color-coded by building type and selection state, plus interactive click-to-inspect metadata (`osmId`, `heightMeters`, `heightEstimated`, `syntheticOccupancy`).
- **MapLibre GL JS Minimap:** Renders an offline vector-free GeoJSON style (`toBengaluruRoadsGeoJson`, `toBengaluruFacilitiesGeoJson`) with zero external tile server dependencies, plus a 2D fallback if WebGL is unavailable.
- **Camera & Environment:** `ISOMETRIC`, `TOP_DOWN`, and `ORBIT` camera presets, `DAY`/`NIGHT` lighting, and toggleable monsoon rain visualization.

## Geographic Disaster Scenarios (`bengaluruSimulationEngine.ts`)
All 5 scenarios are deterministic, seeded educational simulations (`schemaVersion: "8.0.0"`):
1. `bengaluru-ulsoor-monsoon` — Urban Flood Response
2. `bengaluru-cmh-fire` — CMH Road Commercial Fire Cascade
3. `bengaluru-seismic-surge` — Indiranagar Seismic Rescue
4. `bengaluru-grid-blackout` — BESCOM Grid & Hospital Capacity Shortage
5. `bengaluru-chain-reaction` — Cascading Multi-Disaster Emergency

## Routing, Optimization & AI Compatibility
- **Java (`BengaluruGeospatialService.java`):** Reuses `WeightedGraph`, `DijkstraRouter`, `AStarRouter`, `HungarianAssigner`, `DinicMaxFlowSolver`, and `EmergencyTaskScheduler`.
- **TypeScript (`bengaluruRouter.ts`):** Mirrors `DIJKSTRA`, `ASTAR`, `BIDIRECTIONAL_ASTAR`, and Yen-style alternative detour generation with dynamic road closures.
- **AI Safety:** 12-node neural RL policies remain restricted to the Training Arena; Bengaluru uses `heuristic-urgency-dispatch-v1` (`HEURISTIC_RULE_ENGINE`) and counterfactual 12-tick branch previews.
