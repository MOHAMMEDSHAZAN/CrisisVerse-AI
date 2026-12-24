package com.crisisverse.spatial.service;

import com.crisisverse.cache.CacheKeys;
import com.crisisverse.cache.CacheService;
import com.crisisverse.common.ApiException;
import com.crisisverse.redis.RedisProperties;
import com.fasterxml.jackson.core.type.TypeReference;
import com.crisisverse.spatial.dto.SpatialDtos.DisasterImpactRequest;
import com.crisisverse.spatial.dto.SpatialDtos.DisasterImpactView;
import com.crisisverse.spatial.dto.SpatialDtos.DistanceRequest;
import com.crisisverse.spatial.dto.SpatialDtos.DistanceResponse;
import com.crisisverse.spatial.dto.SpatialDtos.GeoJsonFeature;
import com.crisisverse.spatial.dto.SpatialDtos.GeoJsonFeatureCollection;
import com.crisisverse.spatial.dto.SpatialDtos.IntersectionRequest;
import com.crisisverse.spatial.dto.SpatialDtos.NearbyFacilityView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialCapabilitiesView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialDatasetView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialFacilityView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRegionView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRoadNodeView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRoadSegmentView;
import com.crisisverse.spatial.validation.SpatialValidation;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Connection;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class SpatialQueryService {
    private final JdbcTemplate jdbc;
    private final DataSource dataSource;
    private final CacheService cacheService;
    private final RedisProperties redisProperties;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private volatile SpatialCapabilitiesView cachedCapabilities;

    public SpatialQueryService(
            JdbcTemplate jdbc,
            DataSource dataSource,
            CacheService cacheService,
            RedisProperties redisProperties) {
        this.jdbc = jdbc;
        this.dataSource = dataSource;
        this.cacheService = cacheService;
        this.redisProperties = redisProperties;
    }

    public SpatialCapabilitiesView getCapabilities() {
        if (cachedCapabilities != null) {
            return cachedCapabilities;
        }
        String dbProduct = "UNKNOWN";
        try (Connection conn = dataSource.getConnection()) {
            dbProduct = conn.getMetaData().getDatabaseProductName();
        } catch (Exception ignored) {
            // Keep default
        }

        if (!dbProduct.toLowerCase().contains("postgresql")) {
            cachedCapabilities = new SpatialCapabilitiesView(
                    false,
                    null,
                    dbProduct,
                    "PostGIS geospatial queries are disabled in local H2 mode.");
            return cachedCapabilities;
        }

        try {
            String ver = jdbc.queryForObject("SELECT PostGIS_Full_Version()", String.class);
            cachedCapabilities = new SpatialCapabilitiesView(
                    true,
                    ver,
                    dbProduct,
                    "PostGIS extension active (SRID 4326, geography distance, GiST spatial indexes).");
        } catch (Exception ex) {
            cachedCapabilities = new SpatialCapabilitiesView(
                    false,
                    null,
                    dbProduct,
                    "PostgreSQL connected without PostGIS extension.");
        }
        return cachedCapabilities;
    }

    public void requirePostgis() {
        if (!getCapabilities().postgisAvailable()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "SPATIAL_UNAVAILABLE",
                    "PostGIS geospatial engine is unavailable in the active database profile.");
        }
    }

    public List<SpatialDatasetView> listDatasets() {
        requirePostgis();
        String key = CacheKeys.spatialDatasets(redisProperties.getKeyPrefix(), "v1");
        return cacheService.getOrLoad(
                "spatial_datasets",
                key,
                redisProperties.getTtlSpatialDatasetsSec(),
                new TypeReference<List<SpatialDatasetView>>() {},
                () -> jdbc.query(
                """
                SELECT id, name, version, crs, source_description, synthetic, available,
                       bbox_min_lon, bbox_min_lat, bbox_max_lon, bbox_max_lat, imported_at
                FROM spatial_datasets ORDER BY imported_at DESC
                """,
                (rs, i) -> new SpatialDatasetView(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getString("version"),
                        rs.getString("crs"),
                        rs.getString("source_description"),
                        rs.getBoolean("synthetic"),
                        rs.getBoolean("available"),
                        rs.getDouble("bbox_min_lon"),
                        rs.getDouble("bbox_min_lat"),
                        rs.getDouble("bbox_max_lon"),
                        rs.getDouble("bbox_max_lat"),
                        rs.getTimestamp("imported_at").toInstant())));
    }

    public SpatialDatasetView requireDataset(String datasetId) {
        requirePostgis();
        List<SpatialDatasetView> list = jdbc.query(
                """
                SELECT id, name, version, crs, source_description, synthetic, available,
                       bbox_min_lon, bbox_min_lat, bbox_max_lon, bbox_max_lat, imported_at
                FROM spatial_datasets WHERE id = ?
                """,
                (rs, i) -> new SpatialDatasetView(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getString("version"),
                        rs.getString("crs"),
                        rs.getString("source_description"),
                        rs.getBoolean("synthetic"),
                        rs.getBoolean("available"),
                        rs.getDouble("bbox_min_lon"),
                        rs.getDouble("bbox_min_lat"),
                        rs.getDouble("bbox_max_lon"),
                        rs.getDouble("bbox_max_lat"),
                        rs.getTimestamp("imported_at").toInstant()),
                datasetId);
        if (list.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "DATASET_NOT_FOUND", "Spatial dataset not found: " + datasetId);
        }
        return list.get(0);
    }

    public List<SpatialRegionView> listRegions(String datasetId) {
        requirePostgis();
        SpatialDatasetView ds = requireDataset(datasetId);
        String key = CacheKeys.spatialRegions(redisProperties.getKeyPrefix(), datasetId, ds.version());
        return cacheService.getOrLoad(
                "spatial_regions",
                key,
                redisProperties.getTtlSpatialRegionsSec(),
                new TypeReference<List<SpatialRegionView>>() {},
                () -> jdbc.query(
                """
                SELECT id, dataset_id, region_name, region_type, area_sq_meters, ST_AsGeoJSON(geom) AS geojson
                FROM spatial_regions WHERE dataset_id = ? ORDER BY id
                """,
                (rs, i) -> new SpatialRegionView(
                        rs.getString("id"),
                        rs.getString("dataset_id"),
                        rs.getString("region_name"),
                        rs.getString("region_type"),
                        rs.getDouble("area_sq_meters"),
                        rs.getString("geojson")),
                datasetId));
    }

    public SpatialRegionView getRegion(String regionId) {
        requirePostgis();
        List<SpatialRegionView> list = jdbc.query(
                """
                SELECT id, dataset_id, region_name, region_type, area_sq_meters, ST_AsGeoJSON(geom) AS geojson
                FROM spatial_regions WHERE id = ?
                """,
                (rs, i) -> new SpatialRegionView(
                        rs.getString("id"),
                        rs.getString("dataset_id"),
                        rs.getString("region_name"),
                        rs.getString("region_type"),
                        rs.getDouble("area_sq_meters"),
                        rs.getString("geojson")),
                regionId);
        if (list.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "REGION_NOT_FOUND", "Spatial region not found.");
        }
        return list.get(0);
    }

    public List<SpatialRoadNodeView> listRoadNodes(
            String datasetId, Double minLon, Double minLat, Double maxLon, Double maxLat, int limit) {
        requirePostgis();
        int safeLimit = SpatialValidation.validateLimit(limit);
        if (minLon != null && minLat != null && maxLon != null && maxLat != null) {
            SpatialValidation.validateBoundingBox(minLon, minLat, maxLon, maxLat);
            return jdbc.query(
                    """
                    SELECT id, dataset_id, intersection_type, ST_X(geom) AS lon, ST_Y(geom) AS lat
                    FROM spatial_road_nodes
                    WHERE dataset_id = ? AND geom && ST_MakeEnvelope(?, ?, ?, ?, 4326)
                    ORDER BY id LIMIT ?
                    """,
                    (rs, i) -> new SpatialRoadNodeView(
                            rs.getString("id"),
                            rs.getString("dataset_id"),
                            rs.getString("intersection_type"),
                            rs.getDouble("lon"),
                            rs.getDouble("lat")),
                    datasetId, minLon, minLat, maxLon, maxLat, safeLimit);
        }
        return jdbc.query(
                """
                SELECT id, dataset_id, intersection_type, ST_X(geom) AS lon, ST_Y(geom) AS lat
                FROM spatial_road_nodes WHERE dataset_id = ? ORDER BY id LIMIT ?
                """,
                (rs, i) -> new SpatialRoadNodeView(
                        rs.getString("id"),
                        rs.getString("dataset_id"),
                        rs.getString("intersection_type"),
                        rs.getDouble("lon"),
                        rs.getDouble("lat")),
                datasetId, safeLimit);
    }

    public List<SpatialRoadSegmentView> listRoadSegments(
            String datasetId, Double minLon, Double minLat, Double maxLon, Double maxLat, int limit) {
        requirePostgis();
        int safeLimit = SpatialValidation.validateLimit(limit);
        if (minLon != null && minLat != null && maxLon != null && maxLat != null) {
            SpatialValidation.validateBoundingBox(minLon, minLat, maxLon, maxLat);
            return jdbc.query(
                    """
                    SELECT id, dataset_id, from_node_id, to_node_id, road_class, bidirectional,
                           length_meters, base_travel_cost, accessible, ST_AsGeoJSON(geom) AS geojson
                    FROM spatial_road_segments
                    WHERE dataset_id = ? AND geom && ST_MakeEnvelope(?, ?, ?, ?, 4326)
                    ORDER BY id LIMIT ?
                    """,
                    (rs, i) -> new SpatialRoadSegmentView(
                            rs.getString("id"),
                            rs.getString("dataset_id"),
                            rs.getString("from_node_id"),
                            rs.getString("to_node_id"),
                            rs.getString("road_class"),
                            rs.getBoolean("bidirectional"),
                            rs.getDouble("length_meters"),
                            rs.getDouble("base_travel_cost"),
                            rs.getBoolean("accessible"),
                            rs.getString("geojson")),
                    datasetId, minLon, minLat, maxLon, maxLat, safeLimit);
        }
        return jdbc.query(
                """
                SELECT id, dataset_id, from_node_id, to_node_id, road_class, bidirectional,
                       length_meters, base_travel_cost, accessible, ST_AsGeoJSON(geom) AS geojson
                FROM spatial_road_segments WHERE dataset_id = ? ORDER BY id LIMIT ?
                """,
                (rs, i) -> new SpatialRoadSegmentView(
                        rs.getString("id"),
                        rs.getString("dataset_id"),
                        rs.getString("from_node_id"),
                        rs.getString("to_node_id"),
                        rs.getString("road_class"),
                        rs.getBoolean("bidirectional"),
                        rs.getDouble("length_meters"),
                        rs.getDouble("base_travel_cost"),
                        rs.getBoolean("accessible"),
                        rs.getString("geojson")),
                datasetId, safeLimit);
    }

    public GeoJsonFeatureCollection listFacilitiesGeoJson(String datasetId, String facilityType, int limit) {
        requirePostgis();
        int safeLimit = SpatialValidation.validateLimit(limit);
        List<SpatialFacilityView> rows = (facilityType != null && !facilityType.isBlank())
                ? jdbc.query(
                        """
                        SELECT id, dataset_id, facility_name, facility_type, simulated_capacity, available,
                               ST_X(geom) AS lon, ST_Y(geom) AS lat
                        FROM spatial_facilities
                        WHERE dataset_id = ? AND facility_type = ?
                        ORDER BY id LIMIT ?
                        """,
                        (rs, i) -> new SpatialFacilityView(
                                rs.getString("id"),
                                rs.getString("dataset_id"),
                                rs.getString("facility_name"),
                                rs.getString("facility_type"),
                                rs.getInt("simulated_capacity"),
                                rs.getBoolean("available"),
                                rs.getDouble("lon"),
                                rs.getDouble("lat")),
                        datasetId, facilityType.trim().toUpperCase(), safeLimit)
                : jdbc.query(
                        """
                        SELECT id, dataset_id, facility_name, facility_type, simulated_capacity, available,
                               ST_X(geom) AS lon, ST_Y(geom) AS lat
                        FROM spatial_facilities WHERE dataset_id = ? ORDER BY id LIMIT ?
                        """,
                        (rs, i) -> new SpatialFacilityView(
                                rs.getString("id"),
                                rs.getString("dataset_id"),
                                rs.getString("facility_name"),
                                rs.getString("facility_type"),
                                rs.getInt("simulated_capacity"),
                                rs.getBoolean("available"),
                                rs.getDouble("lon"),
                                rs.getDouble("lat")),
                        datasetId, safeLimit);

        List<GeoJsonFeature> features = rows.stream()
                .map(f -> new GeoJsonFeature(
                        "Feature",
                        f.id(),
                        Map.of(
                                "name", f.facilityName(),
                                "facilityType", f.facilityType(),
                                "simulatedCapacity", f.simulatedCapacity(),
                                "available", f.available(),
                                "synthetic", true),
                        Map.of("type", "Point", "coordinates", List.of(f.lon(), f.lat()))))
                .toList();
        return new GeoJsonFeatureCollection("FeatureCollection", features);
    }

    public List<NearbyFacilityView> findNearbyFacilities(
            String datasetId,
            double lon,
            double lat,
            double radiusMeters,
            String facilityType,
            boolean availableOnly,
            int limit) {
        requirePostgis();
        SpatialValidation.validateCoordinate(lon, lat);
        double safeRadius = SpatialValidation.validateRadiusMeters(radiusMeters);
        int safeLimit = SpatialValidation.validateLimit(limit);

        StringBuilder sql = new StringBuilder("""
                SELECT id, dataset_id, facility_name, facility_type, simulated_capacity, available,
                       ST_X(geom) AS lon, ST_Y(geom) AS lat,
                       ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) AS dist_m
                FROM spatial_facilities
                WHERE dataset_id = ?
                  AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)
                """);

        if (availableOnly) {
            sql.append(" AND available = TRUE ");
        }
        if (facilityType != null && !facilityType.isBlank()) {
            sql.append(" AND facility_type = ? ");
        }
        sql.append(" ORDER BY dist_m ASC, id ASC LIMIT ? ");

        Object[] params;
        if (facilityType != null && !facilityType.isBlank()) {
            params = new Object[] {
                lon, lat, datasetId, lon, lat, safeRadius, facilityType.trim().toUpperCase(), safeLimit
            };
        } else {
            params = new Object[] {lon, lat, datasetId, lon, lat, safeRadius, safeLimit};
        }

        SpatialDatasetView ds = requireDataset(datasetId);
        String key = CacheKeys.spatialNearby(
                redisProperties.getKeyPrefix(),
                datasetId,
                ds.version(),
                lon,
                lat,
                safeRadius,
                facilityType,
                availableOnly,
                safeLimit);

        return cacheService.getOrLoad(
                "spatial_nearby",
                key,
                redisProperties.getTtlSpatialNearbySec(),
                new TypeReference<List<NearbyFacilityView>>() {},
                () -> jdbc.query(
                sql.toString(),
                (rs, i) -> new NearbyFacilityView(
                        new SpatialFacilityView(
                                rs.getString("id"),
                                rs.getString("dataset_id"),
                                rs.getString("facility_name"),
                                rs.getString("facility_type"),
                                rs.getInt("simulated_capacity"),
                                rs.getBoolean("available"),
                                rs.getDouble("lon"),
                                rs.getDouble("lat")),
                        Math.round(rs.getDouble("dist_m") * 100.0) / 100.0,
                        "Straight-line geodesic distance (ST_Distance geography); not road travel distance."),
                params));
    }

    public void evictSpatialDatasetCaches(String datasetId, String datasetVersion) {
        cacheService.evictAfterCommit(
                "spatial_datasets", CacheKeys.spatialDatasets(redisProperties.getKeyPrefix(), "v1"));
        if (datasetId != null && datasetVersion != null) {
            cacheService.evictAfterCommit(
                    "spatial_regions",
                    CacheKeys.spatialRegions(redisProperties.getKeyPrefix(), datasetId, datasetVersion));
        }
    }

    public DistanceResponse computeDistance(DistanceRequest req) {
        requirePostgis();
        SpatialValidation.validateCoordinate(req.fromLon(), req.fromLat());
        SpatialValidation.validateCoordinate(req.toLon(), req.toLat());
        Double meters = jdbc.queryForObject(
                """
                SELECT ST_Distance(
                    ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
                    ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography
                )
                """,
                Double.class,
                req.fromLon(), req.fromLat(), req.toLon(), req.toLat());
        return new DistanceResponse(
                meters == null ? 0.0 : Math.round(meters * 100.0) / 100.0,
                "meters",
                "PostGIS ST_Distance(geography, EPSG:4326)");
    }

    public DisasterImpactView analyzeGeoJsonIntersections(IntersectionRequest req) {
        requirePostgis();
        SpatialDatasetView dataset = requireDataset(req.datasetId());
        SpatialValidation.validatePolygonGeoJson(req.polygonGeoJson());

        Boolean validGeom = jdbc.queryForObject(
                "SELECT ST_IsValid(ST_SetSRID(ST_GeomFromGeoJSON(?), 4326))",
                Boolean.class,
                req.polygonGeoJson());
        if (!Boolean.TRUE.equals(validGeom)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GEOMETRY", "Polygon failed ST_IsValid check.");
        }

        List<String> roadIds = jdbc.queryForList(
                """
                SELECT id FROM spatial_road_segments
                WHERE dataset_id = ?
                  AND ST_Intersects(geom, ST_SetSRID(ST_GeomFromGeoJSON(?), 4326))
                ORDER BY id
                """,
                String.class,
                req.datasetId(), req.polygonGeoJson());

        Double roadLen = jdbc.queryForObject(
                """
                SELECT COALESCE(SUM(length_meters), 0) FROM spatial_road_segments
                WHERE dataset_id = ?
                  AND ST_Intersects(geom, ST_SetSRID(ST_GeomFromGeoJSON(?), 4326))
                """,
                Double.class,
                req.datasetId(), req.polygonGeoJson());

        List<String> facIds = jdbc.queryForList(
                """
                SELECT id FROM spatial_facilities
                WHERE dataset_id = ?
                  AND ST_Intersects(geom, ST_SetSRID(ST_GeomFromGeoJSON(?), 4326))
                ORDER BY id
                """,
                String.class,
                req.datasetId(), req.polygonGeoJson());

        Integer cap = jdbc.queryForObject(
                """
                SELECT COALESCE(SUM(simulated_capacity), 0) FROM spatial_facilities
                WHERE dataset_id = ?
                  AND ST_Intersects(geom, ST_SetSRID(ST_GeomFromGeoJSON(?), 4326))
                """,
                Integer.class,
                req.datasetId(), req.polygonGeoJson());

        List<String> regionIds = jdbc.queryForList(
                """
                SELECT id FROM spatial_regions
                WHERE dataset_id = ?
                  AND ST_Intersects(geom, ST_SetSRID(ST_GeomFromGeoJSON(?), 4326))
                ORDER BY id
                """,
                String.class,
                req.datasetId(), req.polygonGeoJson());

        return new DisasterImpactView(
                dataset.id(),
                dataset.version(),
                "custom-geojson",
                "v1",
                roadIds,
                facIds,
                regionIds,
                roadLen == null ? 0.0 : roadLen,
                cap == null ? 0 : cap,
                "Geometric ST_Intersects result only; intersection does not guarantee physical destruction.");
    }

    public DisasterImpactView analyzeDisasterZoneImpact(String userId, DisasterImpactRequest req) {
        requirePostgis();
        SpatialDatasetView dataset = requireDataset(req.datasetId());

        List<Map<String, Object>> zones = jdbc.queryForList(
                """
                SELECT id, owner_user_id, geometry_version, ST_AsGeoJSON(geom) AS geojson
                FROM spatial_disaster_zones WHERE id = ? AND dataset_id = ?
                """,
                req.disasterZoneId(), req.datasetId());
        if (zones.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "DISASTER_ZONE_NOT_FOUND", "Spatial disaster zone not found.");
        }
        Map<String, Object> zone = zones.get(0);
        Object ownerObj = zone.get("owner_user_id");
        if (ownerObj != null && !ownerObj.toString().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You do not own this private disaster zone.");
        }

        String geoJson = zone.get("geojson").toString();
        DisasterImpactView raw = analyzeGeoJsonIntersections(new IntersectionRequest(req.datasetId(), geoJson));
        return new DisasterImpactView(
                dataset.id(),
                dataset.version(),
                req.disasterZoneId(),
                zone.get("geometry_version").toString(),
                raw.affectedRoadSegmentIds(),
                raw.affectedFacilityIds(),
                raw.affectedRegionIds(),
                raw.affectedRoadLengthMeters(),
                raw.affectedSimulatedCapacity(),
                raw.disclaimer());
    }
}
