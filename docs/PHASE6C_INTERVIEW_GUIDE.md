# Phase 6C Interview Guide: PostGIS & Spatial Indexing

## Key Talking Points
1. **Geometry vs Geography in PostGIS**:
   - `geometry(Point, 4326)` stores planar degrees; `geography` computes accurate ellipsoidal distances in meters (`ST_Distance`, `ST_DWithin`, `ST_Area`).
   - Creating a functional GiST index `ON spatial_facilities USING GIST ((geom::geography))` allows `ST_DWithin(geom::geography, ...)` to use an `Index Scan` instead of a sequential scan.
2. **Profile-Isolated Flyway Migrations**:
   - H2 cannot parse `CREATE EXTENSION postgis` or `GEOMETRY(Point, 4326)`. Separating `classpath:db/postgis` (`V5`) from `classpath:db/migration` (`V1`–`V4`) preserves fast local H2 development while validating real PostGIS in Testcontainers CI.
3. **Bridging PostGIS to Pure-Java Graph Algorithms**:
   - Spatial intersection (`ST_Intersects`) identifies flooded road segments in PostGIS, and `SpatialGraphAdapter` feeds the resulting accessible topology into our custom `WeightedGraph` + `DijkstraRouter` / `AStarRouter`.
