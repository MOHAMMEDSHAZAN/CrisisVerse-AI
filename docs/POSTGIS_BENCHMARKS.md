# PostGIS Spatial Benchmarks (Phase 6C)

## Environment
- **Runner**: GitHub Actions `ubuntu-latest` (`PostGIS Spatial Integration (Testcontainers)` job, run `51638088588`)
- **Container Image**: `postgis/postgis:16-3.4-alpine` via Testcontainers `1.21.4`
- **PostGIS Version**: `POSTGIS="3.4.3 0" [EXTENSION] PGSQL="160" GEOS="3.12.2-CAPI-1.18.2" PROJ="9.4.0"`
- **Dataset**: Synthetic 1,005-facility dataset (`5` seeded + `1,000` synthetic benchmark facilities in `synth-city-v1`)

## GiST Spatial Index Verification (`EXPLAIN`)
Query:
```sql
SELECT id FROM spatial_facilities
WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(77.59, 12.97), 4326)::geography, 1000.0);
```
Execution Plan (`ANALYZE spatial_facilities`):
```text
Index Scan using idx_spatial_facilities_geog on spatial_facilities  (cost=0.27..6389.83 rows=1 width=13)
  Index Cond: ((geom)::geography && _st_expand('0101000020E6100000F6285C8FC2655340713D0AD7A3F02940'::geography, '1000'::double precision))
  Filter: st_dwithin((geom)::geography, '0101000020E6100000F6285C8FC2655340713D0AD7A3F02940'::geography, '1000'::double precision, true)
```

## 1,000-Facility Nearby Query Benchmark
- **Warmup**: `3` unmeasured iterations
- **Measured**: `10` iterations (`ST_DWithin` 1500m + `ST_Distance` ordered `LIMIT 10`)
- **Median Latency**: `2.240 ms`
- **P95 Latency**: `3.264 ms`

*Note: Benchmark reflects a synthetic single-container Testcontainers environment on GitHub Actions, not production multi-tenant load.*
