# Spatial Database Schema (V5 Migration)

Migration file: `backend/src/main/resources/db/postgis/V5__postgis_spatial_schema.sql`

## Tables
- **`spatial_datasets`**: Versioned dataset metadata (`id`, `name`, `version`, `crs`, `source_description`, `synthetic`, `available`, bounding box `bbox_min_lon/lat`, `bbox_max_lon/lat`, `imported_at`).
- **`spatial_regions`**: `MultiPolygon` (`SRID 4326`) geographic sectors (`id`, `dataset_id`, `region_name`, `region_type`, `geom`, `area_sq_meters`).
- **`spatial_road_nodes`**: `Point` (`SRID 4326`) intersections (`id`, `dataset_id`, `intersection_type`, `geom`).
- **`spatial_road_segments`**: `LineString` (`SRID 4326`) road edges (`id`, `dataset_id`, `from_node_id`, `to_node_id`, `road_class`, `bidirectional`, `length_meters`, `base_travel_cost`, `accessible`, `geom`).
- **`spatial_facilities`**: `Point` (`SRID 4326`) emergency facilities (`id`, `dataset_id`, `facility_name`, `facility_type`, `simulated_capacity`, `available`, `geom`).
- **`spatial_disaster_zones`**: `Polygon` (`SRID 4326`) hazard zones (`id`, `dataset_id`, `owner_user_id`, `disaster_type`, `severity`, `geometry_version`, `simulation_timestamp`, `geom`).

## Spatial Indexes (GiST)
- `idx_spatial_regions_geom` ON `spatial_regions USING GIST (geom)`
- `idx_spatial_road_nodes_geom` ON `spatial_road_nodes USING GIST (geom)`
- `idx_spatial_road_segments_geom` ON `spatial_road_segments USING GIST (geom)`
- `idx_spatial_facilities_geom` ON `spatial_facilities USING GIST (geom)`
- `idx_spatial_facilities_geog` ON `spatial_facilities USING GIST ((geom::geography))` (used for meter-accurate `ST_DWithin` queries)
- `idx_spatial_disaster_zones_geom` ON `spatial_disaster_zones USING GIST (geom)`
