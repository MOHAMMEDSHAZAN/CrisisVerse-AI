# Spatial API Reference (`/api/v1/spatial`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/spatial/capabilities` | Public | Returns `postgisAvailable`, `postgisVersion`, `databaseProduct`, and `note`. |
| `GET` | `/api/v1/spatial/datasets` | JWT | Lists available spatial datasets (`synth-city-v1`). |
| `GET` | `/api/v1/spatial/regions` | JWT | Lists regions with `ST_Area(...::geography)` and GeoJSON geometry. |
| `GET` | `/api/v1/spatial/regions/{regionId}` | JWT | Returns a single region by ID. |
| `GET` | `/api/v1/spatial/roads/nodes` | JWT | Lists road nodes with optional `ST_MakeEnvelope` bbox filter and `limit` (`1..200`). |
| `GET` | `/api/v1/spatial/roads/segments` | JWT | Lists road segments with optional bbox filter and `limit` (`1..200`). |
| `GET` | `/api/v1/spatial/facilities` | JWT | Returns facilities as a GeoJSON `FeatureCollection`. |
| `GET` | `/api/v1/spatial/facilities/nearby` | JWT | Finds facilities within `radiusMeters` (`1..50000`) using `ST_DWithin` and `ST_Distance`. |
| `POST` | `/api/v1/spatial/distance` | JWT | Computes geodesic distance in meters between two WGS84 points (`ST_Distance`). |
| `POST` | `/api/v1/spatial/intersections` | JWT | Evaluates `ST_Intersects` against a validated GeoJSON `Polygon`. |
| `POST` | `/api/v1/spatial/disaster-impact` | JWT | Evaluates `ST_Intersects` for a persisted `spatial_disaster_zones` record. |
| `POST` | `/api/v1/spatial/route` | JWT | Runs `DIJKSTRA` or `ASTAR` over `spatial_road_segments`, avoiding disaster-intersecting roads. |

When PostGIS is unavailable (e.g., local H2 profile), all endpoints except `/capabilities` return HTTP `503 Service Unavailable` with error code `SPATIAL_UNAVAILABLE`.
