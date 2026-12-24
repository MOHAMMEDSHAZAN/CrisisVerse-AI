package com.crisisverse.spatial.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Seeds a synthetic educational spatial dataset when PostGIS is active.
 * Never imports real Bengaluru OpenStreetMap data.
 */
@Component
public class SpatialDataSeeder implements ApplicationRunner {
    private final SpatialQueryService spatialQueryService;
    private final JdbcTemplate jdbc;

    public SpatialDataSeeder(SpatialQueryService spatialQueryService, JdbcTemplate jdbc) {
        this.spatialQueryService = spatialQueryService;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!spatialQueryService.getCapabilities().postgisAvailable()) {
            return;
        }
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM spatial_datasets WHERE id = 'synth-city-v1'", Integer.class);
        if (count != null && count > 0) {
            return;
        }

        jdbc.update("""
                INSERT INTO spatial_datasets (id, name, version, crs, source_description, synthetic, available, bbox_min_lon, bbox_min_lat, bbox_max_lon, bbox_max_lat, imported_at)
                VALUES ('synth-city-v1', 'Synthetic Urban Test Grid (Educational)', '1.0.0', 'EPSG:4326', 'Synthetic educational test dataset; not real Bengaluru OSM data', TRUE, TRUE, 77.58, 12.96, 77.61, 12.99, CURRENT_TIMESTAMP)
                """);

        // 2 Regions
        jdbc.update("""
                INSERT INTO spatial_regions (id, dataset_id, region_name, region_type, geom, area_sq_meters)
                VALUES ('reg-west', 'synth-city-v1', 'Synthetic West Sector', 'SECTOR',
                        ST_Multi(ST_SetSRID(ST_GeomFromText('POLYGON((77.58 12.96, 77.595 12.96, 77.595 12.985, 77.58 12.985, 77.58 12.96))'), 4326)),
                        ST_Area(ST_SetSRID(ST_GeomFromText('POLYGON((77.58 12.96, 77.595 12.96, 77.595 12.985, 77.58 12.985, 77.58 12.96))'), 4326)::geography))
                """);

        // 3x3 Synthetic Road Nodes
        double[] lons = {77.58, 77.59, 77.60};
        double[] lats = {12.96, 12.97, 12.98};
        for (int r = 0; r < 3; r++) {
            for (int c = 0; c < 3; c++) {
                String id = "SN_" + r + "_" + c;
                jdbc.update(
                        "INSERT INTO spatial_road_nodes (id, dataset_id, intersection_type, geom) VALUES (?, 'synth-city-v1', 'SIGNALIZED', ST_SetSRID(ST_MakePoint(?, ?), 4326))",
                        id, lons[c], lats[r]);
            }
        }

        // Road Segments
        for (int r = 0; r < 3; r++) {
            for (int c = 0; c < 3; c++) {
                if (c + 1 < 3) {
                    String id = "SE_H_" + r + "_" + c;
                    String from = "SN_" + r + "_" + c;
                    String to = "SN_" + r + "_" + (c + 1);
                    jdbc.update("""
                            INSERT INTO spatial_road_segments (id, dataset_id, from_node_id, to_node_id, road_class, bidirectional, length_meters, base_travel_cost, accessible, geom)
                            VALUES (?, 'synth-city-v1', ?, ?, 'ARTERIAL', TRUE,
                                    ST_Length(ST_MakeLine(ST_SetSRID(ST_MakePoint(?, ?), 4326), ST_SetSRID(ST_MakePoint(?, ?), 4326))::geography),
                                    100.0, TRUE,
                                    ST_MakeLine(ST_SetSRID(ST_MakePoint(?, ?), 4326), ST_SetSRID(ST_MakePoint(?, ?), 4326)))
                            """, id, from, to, lons[c], lats[r], lons[c + 1], lats[r], lons[c], lats[r], lons[c + 1], lats[r]);
                }
                if (r + 1 < 3) {
                    String id = "SE_V_" + r + "_" + c;
                    String from = "SN_" + r + "_" + c;
                    String to = "SN_" + (r + 1) + "_" + c;
                    jdbc.update("""
                            INSERT INTO spatial_road_segments (id, dataset_id, from_node_id, to_node_id, road_class, bidirectional, length_meters, base_travel_cost, accessible, geom)
                            VALUES (?, 'synth-city-v1', ?, ?, 'COLLECTOR', TRUE,
                                    ST_Length(ST_MakeLine(ST_SetSRID(ST_MakePoint(?, ?), 4326), ST_SetSRID(ST_MakePoint(?, ?), 4326))::geography),
                                    110.0, TRUE,
                                    ST_MakeLine(ST_SetSRID(ST_MakePoint(?, ?), 4326), ST_SetSRID(ST_MakePoint(?, ?), 4326)))
                            """, id, from, to, lons[c], lats[r], lons[c], lats[r + 1], lons[c], lats[r], lons[c], lats[r + 1]);
                }
            }
        }

        // Synthetic Facilities
        Object[][] facs = {
            {"fac-hosp-1", "Synthetic Central Hospital", "HOSPITAL", 120, true, 77.581, 12.961},
            {"fac-hosp-2", "Synthetic North Clinic", "HOSPITAL", 60, true, 77.599, 12.979},
            {"fac-shel-1", "Synthetic East Shelter", "SHELTER", 250, true, 77.600, 12.965},
            {"fac-fire-1", "Synthetic Fire Station 1", "FIRE_STATION", 15, true, 77.585, 12.972},
            {"fac-resc-1", "Synthetic Rescue Depot", "RESCUE_CENTER", 30, true, 77.591, 12.971}
        };
        for (Object[] f : facs) {
            jdbc.update(
                    "INSERT INTO spatial_facilities (id, dataset_id, facility_name, facility_type, simulated_capacity, available, geom) VALUES (?, 'synth-city-v1', ?, ?, ?, ?, ST_SetSRID(ST_MakePoint(?, ?), 4326))",
                    f[0], f[1], f[2], f[3], f[4], f[5], f[6]);
        }

        // Shared Synthetic Flood Zone Polygon intersecting SN_1_1 area
        jdbc.update("""
                INSERT INTO spatial_disaster_zones (id, dataset_id, owner_user_id, disaster_type, severity, geometry_version, simulation_timestamp, geom)
                VALUES ('zone-flood-1', 'synth-city-v1', NULL, 'FLOOD', 0.75, 'v1', CURRENT_TIMESTAMP,
                        ST_SetSRID(ST_GeomFromText('POLYGON((77.588 12.968, 77.593 12.968, 77.593 12.973, 77.588 12.973, 77.588 12.968))'), 4326))
                """);
    }
}
