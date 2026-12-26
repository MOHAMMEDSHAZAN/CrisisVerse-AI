ALTER TABLE spatial_datasets
    ADD COLUMN IF NOT EXISTS license_name VARCHAR(60) NOT NULL DEFAULT 'ODbL-1.0',
    ADD COLUMN IF NOT EXISTS attribution VARCHAR(400) NOT NULL DEFAULT '© OpenStreetMap contributors (ODbL 1.0)';

CREATE TABLE IF NOT EXISTS spatial_buildings (
    id VARCHAR(60) PRIMARY KEY,
    dataset_id VARCHAR(60) NOT NULL REFERENCES spatial_datasets(id) ON DELETE CASCADE,
    osm_id VARCHAR(60) NOT NULL,
    building_name VARCHAR(160) NOT NULL,
    building_type VARCHAR(40) NOT NULL,
    height_meters DOUBLE PRECISION NOT NULL CHECK (height_meters > 0),
    height_estimated BOOLEAN NOT NULL DEFAULT TRUE,
    synthetic_occupancy INTEGER NOT NULL DEFAULT 0 CHECK (synthetic_occupancy >= 0),
    geom geometry(Polygon, 4326) NOT NULL,
    metadata_json VARCHAR(1000) NOT NULL DEFAULT '{}',
    CONSTRAINT uq_spatial_buildings_dataset_osm UNIQUE (dataset_id, osm_id)
);

CREATE TABLE IF NOT EXISTS spatial_water_bodies (
    id VARCHAR(60) PRIMARY KEY,
    dataset_id VARCHAR(60) NOT NULL REFERENCES spatial_datasets(id) ON DELETE CASCADE,
    zone_name VARCHAR(160) NOT NULL,
    zone_type VARCHAR(30) NOT NULL,
    geom geometry(Polygon, 4326) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_spatial_buildings_geom ON spatial_buildings USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_spatial_buildings_dataset ON spatial_buildings(dataset_id);
CREATE INDEX IF NOT EXISTS idx_spatial_water_geom ON spatial_water_bodies USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_spatial_water_dataset ON spatial_water_bodies(dataset_id);
