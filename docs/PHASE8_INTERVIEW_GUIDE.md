# Phase 8 Technical Interview Guide

## 1. Spatial Databases & PostGIS (`V5`, `V9`)
- **EPSG:4326 + GiST Indexes:** All geographic features are stored in WGS84 (`SRID 4326`) with GiST spatial indexes (`idx_spatial_buildings_geom`, `idx_spatial_road_segments_geom`) for sub-5ms bounding-box and radius queries (`ST_Intersects`, `ST_DWithin`).
- **Dual-Profile Compatibility:** Profile-isolated migrations (`db/postgis/`) keep local H2 fast and dependency-free while GitHub Actions runs full PostGIS verification.

## 2. Coordinate Transformations & 3D Rendering
- **Tangent-Plane Projection:** `wgs84ToLocal3D` converts `(lon, lat)` relative to Indiranagar origin `(77.6365, 12.9790)` into local meters scaled by `0.08` (`+X = East`, `-Z = North`, `+Y = Elevation`).
- **Rendering Performance:** `BengaluruDigitalTwinCanvas` uses `THREE.InstancedMesh` with `frustumCulled` for 56 buildings in a single draw call instead of 56 separate meshes, plus lazy-loaded `BengaluruDigitalTwinView`.

## 3. Graph Routing & Disaster Optimization
- **Algorithm Reuse:** `BengaluruGeospatialService` adapts the Phase 5E pure-Java `WeightedGraph`, `DijkstraRouter`, `AStarRouter`, `HungarianAssigner`, `DinicMaxFlowSolver`, and `EmergencyTaskScheduler` directly onto the Bengaluru topology.
- **Safety & AI Compatibility:** 12-node neural RL policies are explicitly blocked from 3D Bengaluru gameplay; `heuristic-urgency-dispatch-v1` and deterministic A* routing are used instead.
