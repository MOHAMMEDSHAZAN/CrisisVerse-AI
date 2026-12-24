package com.crisisverse.spatial.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class SpatialDtos {
    private SpatialDtos() {}

    public record SpatialCapabilitiesView(
            boolean postgisAvailable,
            String postgisVersion,
            String databaseProduct,
            String note) {}

    public record SpatialDatasetView(
            String id,
            String name,
            String version,
            String crs,
            String sourceDescription,
            boolean synthetic,
            boolean available,
            double minLon,
            double minLat,
            double maxLon,
            double maxLat,
            Instant importedAt) {}

    public record SpatialRegionView(
            String id,
            String datasetId,
            String regionName,
            String regionType,
            double areaSqMeters,
            String geoJsonGeometry) {}

    public record SpatialRoadNodeView(
            String id,
            String datasetId,
            String intersectionType,
            double lon,
            double lat) {}

    public record SpatialRoadSegmentView(
            String id,
            String datasetId,
            String fromNodeId,
            String toNodeId,
            String roadClass,
            boolean bidirectional,
            double lengthMeters,
            double baseTravelCost,
            boolean accessible,
            String geoJsonGeometry) {}

    public record SpatialFacilityView(
            String id,
            String datasetId,
            String facilityName,
            String facilityType,
            int simulatedCapacity,
            boolean available,
            double lon,
            double lat) {}

    public record NearbyFacilityView(
            SpatialFacilityView facility,
            double straightLineDistanceMeters,
            String distanceNote) {}

    public record DistanceRequest(
            double fromLon,
            double fromLat,
            double toLon,
            double toLat) {}

    public record DistanceResponse(
            double distanceMeters,
            String unit,
            String calculationMethod) {}

    public record IntersectionRequest(
            @NotBlank String datasetId,
            @NotBlank String polygonGeoJson) {}

    public record DisasterImpactRequest(
            @NotBlank String datasetId,
            @NotBlank String disasterZoneId,
            boolean closeIntersectingRoads) {}

    public record DisasterImpactView(
            String datasetId,
            String datasetVersion,
            String disasterZoneId,
            String geometryVersion,
            List<String> affectedRoadSegmentIds,
            List<String> affectedFacilityIds,
            List<String> affectedRegionIds,
            double affectedRoadLengthMeters,
            int affectedSimulatedCapacity,
            String disclaimer) {}

    public record SpatialRouteRequest(
            @NotBlank String datasetId,
            @NotBlank String fromNodeId,
            @NotBlank String toNodeId,
            String disasterZoneId,
            String algorithm,
            boolean optimizeByTravelCost) {}

    public record SpatialRouteResponse(
            String datasetId,
            String datasetVersion,
            String algorithm,
            boolean reachable,
            List<String> nodeIds,
            List<String> segmentIds,
            double totalLengthMeters,
            double totalModeledCost,
            int exploredNodes,
            long executionTimeNanos,
            String routeGeoJson,
            String note) {}

    public record GeoJsonFeature(
            String type,
            String id,
            Map<String, Object> properties,
            Object geometry) {}

    public record GeoJsonFeatureCollection(
            String type,
            List<GeoJsonFeature> features) {}
}
