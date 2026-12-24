CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE spatial_datasets (
    id VARCHAR(60) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    version VARCHAR(30) NOT NULL,
    crs VARCHAR(30) NOT NULL DEFAULT 'EPSG:4326',
    source_description VARCHAR(300) NOT NULL,
    synthetic BOOLEAN NOT NULL DEFAULT TRUE,
    available BOOLEAN NOT NULL DEFAULT TRUE,
    bbox_min_lon DOUBLE PRECISION NOT NULL,
    bbox_min_lat DOUBLE PRECISION NOT NULL,
    bbox_max_lon DOUBLE PRECISION NOT NULL,
    bbox_max_lat DOUBLE PRECISION NOT NULL,
    imported_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE spatial_regions (
    id VARCHAR(60) PRIMARY KEY,
    dataset_id VARCHAR(60) NOT NULL REFERENCES spatial_datasets(id) ON DELETE CASCADE,
    region_name VARCHAR(120) NOT NULL,
    region_type VARCHAR(40) NOT NULL,
    geom geometry(MultiPolygon, 4326) NOT NULL,
    area_sq_meters DOUBLE PRECISION NOT NULL CHECK (area_sq_meters >= 0),
    metadata_json VARCHAR(1000) NOT NULL DEFAULT '{}'
);

CREATE TABLE spatial_road_nodes (
    id VARCHAR(60) PRIMARY KEY,
    dataset_id VARCHAR(60) NOT NULL REFERENCES spatial_datasets(id) ON DELETE CASCADE,
    intersection_type VARCHAR(40) NOT NULL,
    geom geometry(Point, 4326) NOT NULL,
    metadata_json VARCHAR(1000) NOT NULL DEFAULT '{}'
);

CREATE TABLE spatial_road_segments (
    id VARCHAR(60) PRIMARY KEY,
    dataset_id VARCHAR(60) NOT NULL REFERENCES spatial_datasets(id) ON DELETE CASCADE,
    from_node_id VARCHAR(60) NOT NULL REFERENCES spatial_road_nodes(id) ON DELETE CASCADE,
    to_node_id VARCHAR(60) NOT NULL REFERENCES spatial_road_nodes(id) ON DELETE CASCADE,
    road_class VARCHAR(40) NOT NULL,
    bidirectional BOOLEAN NOT NULL DEFAULT TRUE,
    length_meters DOUBLE PRECISION NOT NULL CHECK (length_meters >= 0),
    base_travel_cost DOUBLE PRECISION NOT NULL CHECK (base_travel_cost >= 0),
    accessible BOOLEAN NOT NULL DEFAULT TRUE,
    geom geometry(LineString, 4326) NOT NULL,
    metadata_json VARCHAR(1000) NOT NULL DEFAULT '{}'
);

CREATE TABLE spatial_facilities (
    id VARCHAR(60) PRIMARY KEY,
    dataset_id VARCHAR(60) NOT NULL REFERENCES spatial_datasets(id) ON DELETE CASCADE,
    facility_name VARCHAR(120) NOT NULL,
    facility_type VARCHAR(30) NOT NULL,
    simulated_capacity INTEGER NOT NULL CHECK (simulated_capacity >= 0),
    available BOOLEAN NOT NULL DEFAULT TRUE,
    geom geometry(Point, 4326) NOT NULL,
    metadata_json VARCHAR(1000) NOT NULL DEFAULT '{}'
);

CREATE TABLE spatial_disaster_zones (
    id VARCHAR(60) PRIMARY KEY,
    dataset_id VARCHAR(60) NOT NULL REFERENCES spatial_datasets(id) ON DELETE CASCADE,
    owner_user_id VARCHAR(36) REFERENCES user_accounts(id) ON DELETE CASCADE,
    disaster_type VARCHAR(30) NOT NULL,
    severity DOUBLE PRECISION NOT NULL CHECK (severity >= 0 AND severity <= 1),
    geometry_version VARCHAR(30) NOT NULL,
    simulation_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    geom geometry(Polygon, 4326) NOT NULL
);

CREATE INDEX idx_spatial_regions_geom ON spatial_regions USING GIST (geom);
CREATE INDEX idx_spatial_road_nodes_geom ON spatial_road_nodes USING GIST (geom);
CREATE INDEX idx_spatial_road_segments_geom ON spatial_road_segments USING GIST (geom);
CREATE INDEX idx_spatial_facilities_geom ON spatial_facilities USING GIST (geom);
CREATE INDEX idx_spatial_facilities_geog ON spatial_facilities USING GIST ((geom::geography));
CREATE INDEX idx_spatial_disaster_zones_geom ON spatial_disaster_zones USING GIST (geom);
CREATE INDEX idx_spatial_facilities_dataset_type ON spatial_facilities(dataset_id, facility_type);
CREATE INDEX idx_spatial_segments_dataset ON spatial_road_segments(dataset_id);
CREATE INDEX idx_spatial_zones_owner ON spatial_disaster_zones(owner_user_id);
