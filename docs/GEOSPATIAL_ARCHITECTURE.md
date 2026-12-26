# Geospatial Architecture & Coordinate Conventions (Phase 8A)

## Bounded Study Region
- **Region:** Indiranagar–Ulsoor, Bengaluru, Karnataka, India
- **Dataset ID:** `bengaluru-indiranagar-v1` (Graph version `blr-graph-v1`)
- **WGS84 Bounding Box (`EPSG:4326`):** `lon [77.618, 77.655]`, `lat [12.968, 12.990]`
- **Origin:** `77.6365°E, 12.9790°N` (local `(0, 0)`)
- **Projection:** Equirectangular local metric tangent plane scaled by `0.08` (`100 m = 8.0` Three.js world units; `+X = East`, `-Z = North`, `+Y = Elevation`).
- **License & Attribution:** `ODbL-1.0` — `© OpenStreetMap contributors (ODbL 1.0) + CrisisVerse Synthetic Building Heights`.

## Dataset Counts
- **Road Nodes (Intersections):** `42`
- **Road Segments:** `71` (`ARTERIAL`, `SECONDARY`, `RESIDENTIAL`)
- **Building Footprints:** `56` (`heightEstimated: true` explicitly flagged where OSM height tags are absent)
- **Emergency Facilities:** `5` (Manipal Hospital, Chinmaya Mission Hospital, Halasuru Fire Station, Indiranagar BESCOM Substation, Ulsoor Relief Shelter)
- **Water Bodies & Parks:** `3` (Ulsoor Lake Basin, Indiranagar Defence Colony Park, Domlur Green Belt)

## PostGIS & H2 Compatibility
- Flyway `V9__bengaluru_buildings_schema.sql` (PostGIS-isolated under `db/postgis/`) adds `spatial_buildings` and `spatial_water_bodies` with `geometry(Polygon, 4326)` and GiST spatial indexes.
- `BengaluruGeospatialController` (`/api/v1/geospatial/**`) serves both PostGIS and local H2 development modes without breaking offline gameplay.
- `scripts/fetch_bengaluru_osm.py` provides bounded Overpass acquisition with explicit `User-Agent` and offline fallback.
