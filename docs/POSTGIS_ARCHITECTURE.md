# PostGIS Geospatial Architecture (Phase 6C)

## Overview
Phase 6C introduces a modular geospatial intelligence layer (`com.crisisverse.spatial`) into the CrisisVerse AI Spring Boot modular monolith, backed by **PostgreSQL 16 + PostGIS 3.4** (`postgis/postgis:16-3.4-alpine`).

## Design Principles
1. **Profile-Isolated Migrations**:
   - Local H2 (`dev`, `test`) and PostgreSQL-only (`integration-test`, `dev-postgres`) profiles load only `classpath:db/migration` (`V1`–`V4`).
   - PostGIS profiles (`postgis-test`, `dev-postgis`) load `classpath:db/migration,classpath:db/postgis` (`V1`–`V5`), enabling `CREATE EXTENSION IF NOT EXISTS postgis` and creating spatial tables and GiST indexes.
2. **Graceful H2 Fallback**:
   - `SpatialQueryService.getCapabilities()` inspects `DatabaseMetaData.getDatabaseProductName()` and queries `SELECT PostGIS_Full_Version()` when PostgreSQL is active.
   - On H2, `/api/v1/spatial/capabilities` returns `postgisAvailable: false` (HTTP `200`), and all spatial query endpoints return HTTP `503 SPATIAL_UNAVAILABLE`.
3. **Synthetic Coordinate Separation**:
   - All Phase 6C spatial tables store `SRID 4326` (`EPSG:4326`) coordinates for the synthetic educational dataset (`synth-city-v1`), kept strictly separate from the 3D Three.js simulation coordinate system and without real Bengaluru OpenStreetMap data.
4. **Pure-Java Graph Routing Integration**:
   - `SpatialGraphAdapter` loads road nodes/segments from PostGIS, applies `ST_Intersects` disaster-zone closures, and delegates pathfinding to the pure-Java `DijkstraRouter` and `AStarRouter`.
