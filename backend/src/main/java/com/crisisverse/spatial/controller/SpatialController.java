package com.crisisverse.spatial.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.spatial.dto.SpatialDtos.DisasterImpactRequest;
import com.crisisverse.spatial.dto.SpatialDtos.DisasterImpactView;
import com.crisisverse.spatial.dto.SpatialDtos.DistanceRequest;
import com.crisisverse.spatial.dto.SpatialDtos.DistanceResponse;
import com.crisisverse.spatial.dto.SpatialDtos.GeoJsonFeatureCollection;
import com.crisisverse.spatial.dto.SpatialDtos.IntersectionRequest;
import com.crisisverse.spatial.dto.SpatialDtos.NearbyFacilityView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialCapabilitiesView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialDatasetView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRegionView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRoadNodeView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRoadSegmentView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRouteRequest;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRouteResponse;
import com.crisisverse.spatial.service.SpatialGraphAdapter;
import com.crisisverse.spatial.service.SpatialQueryService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/spatial")
public class SpatialController {
    private final SpatialQueryService spatialQueryService;
    private final SpatialGraphAdapter spatialGraphAdapter;

    public SpatialController(
            SpatialQueryService spatialQueryService, SpatialGraphAdapter spatialGraphAdapter) {
        this.spatialQueryService = spatialQueryService;
        this.spatialGraphAdapter = spatialGraphAdapter;
    }

    @GetMapping("/capabilities")
    public SpatialCapabilitiesView capabilities() {
        return spatialQueryService.getCapabilities();
    }

    @GetMapping("/datasets")
    public List<SpatialDatasetView> datasets() {
        return spatialQueryService.listDatasets();
    }

    @GetMapping("/regions")
    public List<SpatialRegionView> regions(@RequestParam(defaultValue = "synth-city-v1") String datasetId) {
        return spatialQueryService.listRegions(datasetId);
    }

    @GetMapping("/regions/{regionId}")
    public SpatialRegionView region(@PathVariable String regionId) {
        return spatialQueryService.getRegion(regionId);
    }

    @GetMapping("/roads/nodes")
    public List<SpatialRoadNodeView> roadNodes(
            @RequestParam(defaultValue = "synth-city-v1") String datasetId,
            @RequestParam(required = false) Double minLon,
            @RequestParam(required = false) Double minLat,
            @RequestParam(required = false) Double maxLon,
            @RequestParam(required = false) Double maxLat,
            @RequestParam(defaultValue = "100") int limit) {
        return spatialQueryService.listRoadNodes(datasetId, minLon, minLat, maxLon, maxLat, limit);
    }

    @GetMapping("/roads/segments")
    public List<SpatialRoadSegmentView> roadSegments(
            @RequestParam(defaultValue = "synth-city-v1") String datasetId,
            @RequestParam(required = false) Double minLon,
            @RequestParam(required = false) Double minLat,
            @RequestParam(required = false) Double maxLon,
            @RequestParam(required = false) Double maxLat,
            @RequestParam(defaultValue = "100") int limit) {
        return spatialQueryService.listRoadSegments(datasetId, minLon, minLat, maxLon, maxLat, limit);
    }

    @GetMapping("/facilities")
    public GeoJsonFeatureCollection facilities(
            @RequestParam(defaultValue = "synth-city-v1") String datasetId,
            @RequestParam(required = false) String facilityType,
            @RequestParam(defaultValue = "100") int limit) {
        return spatialQueryService.listFacilitiesGeoJson(datasetId, facilityType, limit);
    }

    @GetMapping("/facilities/nearby")
    public List<NearbyFacilityView> nearbyFacilities(
            @RequestParam(defaultValue = "synth-city-v1") String datasetId,
            @RequestParam double lon,
            @RequestParam double lat,
            @RequestParam(defaultValue = "2000") double radiusMeters,
            @RequestParam(required = false) String facilityType,
            @RequestParam(defaultValue = "true") boolean availableOnly,
            @RequestParam(defaultValue = "10") int limit) {
        return spatialQueryService.findNearbyFacilities(
                datasetId, lon, lat, radiusMeters, facilityType, availableOnly, limit);
    }

    @PostMapping("/distance")
    public DistanceResponse distance(@Valid @RequestBody DistanceRequest request) {
        return spatialQueryService.computeDistance(request);
    }

    @PostMapping("/intersections")
    public DisasterImpactView intersections(@Valid @RequestBody IntersectionRequest request) {
        return spatialQueryService.analyzeGeoJsonIntersections(request);
    }

    @PostMapping("/disaster-impact")
    public DisasterImpactView disasterImpact(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody DisasterImpactRequest request) {
        return spatialQueryService.analyzeDisasterZoneImpact(principal.userId(), request);
    }

    @PostMapping("/route")
    public SpatialRouteResponse route(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody SpatialRouteRequest request) {
        return spatialGraphAdapter.computeSpatialRoute(principal.userId(), request);
    }
}
