# Disaster Impact Analysis (`ST_Intersects`)

`POST /api/v1/spatial/disaster-impact` and `POST /api/v1/spatial/intersections` evaluate spatial intersections using PostGIS:

- **Persisted Zone Impact**: Looks up `spatial_disaster_zones` by `id` and `dataset_id` (enforcing ownership when `owner_user_id` is non-null).
- **Road Segment Intersection**: `SELECT id FROM spatial_road_segments WHERE dataset_id = ? AND ST_Intersects(geom, <zone_geom>)`.
- **Facility Intersection**: `SELECT id FROM spatial_facilities WHERE dataset_id = ? AND ST_Intersects(geom, <zone_geom>)`.
- **GeoJSON Polygon Validation**: Custom polygons are parsed via `ST_GeomFromGeoJSON`, assigned `SRID 4326`, checked for `ST_GeometryType = 'ST_Polygon'`, and validated with `ST_IsValid`. Invalid or non-polygon geometries return HTTP `400 Bad Request`.
