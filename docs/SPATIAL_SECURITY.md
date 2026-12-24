# Spatial API Security & Validation

- **Authentication**:
  - `GET /api/v1/spatial/capabilities` is permitted publicly so the frontend can detect H2 vs PostGIS mode before login.
  - All other `/api/v1/spatial/**` endpoints require a valid JWT (`SecurityConfig`).
- **Input Validation (`SpatialValidation`)**:
  - Coordinates: `lon` in `[-180, 180]`, `lat` in `[-90, 90]`, finite values only.
  - Bounding boxes: `minLon < maxLon`, `minLat < maxLat`, max span `<= 10.0` degrees.
  - Radius: `1.0 <= radiusMeters <= 50000.0`.
  - Limits: clamped to `[1, 200]`.
  - GeoJSON payload: max `32768` characters, `Polygon` type enforced, `ST_IsValid` verified in PostGIS.
- **SQL Injection Prevention**: All spatial queries use `JdbcTemplate` parameterized `?` bindings; no string concatenation of user input into SQL.
- **Ownership**: `spatial_disaster_zones` with a non-null `owner_user_id` are restricted to the owning user.
