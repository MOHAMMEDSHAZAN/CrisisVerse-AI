package com.crisisverse.spatial.controller;

import com.crisisverse.optimization.flow.DinicMaxFlowSolver.MaxFlowResult;
import com.crisisverse.spatial.service.BengaluruGeospatialService;
import com.crisisverse.spatial.service.BengaluruGeospatialService.BengaluruDispatchRequest;
import com.crisisverse.spatial.service.BengaluruGeospatialService.BengaluruDispatchResponse;
import com.crisisverse.spatial.service.BengaluruGeospatialService.BengaluruEvacuationRequest;
import com.crisisverse.spatial.service.BengaluruGeospatialService.BengaluruRouteComparisonResponse;
import com.crisisverse.spatial.service.BengaluruGeospatialService.BengaluruRouteRequest;
import com.crisisverse.spatial.service.BengaluruGeospatialService.GeoBuildingView;
import com.crisisverse.spatial.service.BengaluruGeospatialService.GeoDatasetManifest;
import com.crisisverse.spatial.service.BengaluruGeospatialService.GeoFacilityView;
import com.crisisverse.spatial.service.BengaluruGeospatialService.NearestRoadResponse;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/geospatial")
public class BengaluruGeospatialController {
    private final BengaluruGeospatialService service;

    public BengaluruGeospatialController(BengaluruGeospatialService service) {
        this.service = service;
    }

    @GetMapping("/datasets")
    public List<GeoDatasetManifest> listDatasets() {
        return service.listDatasets();
    }

    @GetMapping("/datasets/{datasetId}")
    public GeoDatasetManifest getDataset(@PathVariable String datasetId) {
        return service.getManifest(datasetId);
    }

    @GetMapping("/datasets/{datasetId}/roads")
    public Map<String, Object> getRoads(@PathVariable String datasetId) {
        return service.getRoads(datasetId);
    }

    @GetMapping("/datasets/{datasetId}/graph")
    public Map<String, Object> getGraph(@PathVariable String datasetId) {
        return service.getRoads(datasetId);
    }

    @GetMapping("/datasets/{datasetId}/buildings")
    public List<GeoBuildingView> getBuildings(
            @PathVariable String datasetId,
            @RequestParam(required = false) Double minLon,
            @RequestParam(required = false) Double minLat,
            @RequestParam(required = false) Double maxLon,
            @RequestParam(required = false) Double maxLat,
            @RequestParam(defaultValue = "200") int limit) {
        return service.getBuildings(datasetId, minLon, minLat, maxLon, maxLat, limit);
    }

    @GetMapping("/datasets/{datasetId}/facilities")
    public List<GeoFacilityView> getFacilities(@PathVariable String datasetId) {
        return service.getFacilities(datasetId);
    }

    @PostMapping("/nearest-road")
    public NearestRoadResponse nearestRoad(@RequestBody Map<String, Double> body) {
        double lon = body.getOrDefault("lon", BengaluruGeospatialService.ORIGIN_LON);
        double lat = body.getOrDefault("lat", BengaluruGeospatialService.ORIGIN_LAT);
        return service.findNearestRoad(lon, lat);
    }

    @PostMapping({"/routing/shortest-path", "/routing/alternatives"})
    public BengaluruRouteComparisonResponse route(@RequestBody BengaluruRouteRequest request) {
        return service.compareRoutes(request);
    }

    @PostMapping({"/optimization/dispatch", "/optimization/schedule"})
    public BengaluruDispatchResponse dispatch(@RequestBody BengaluruDispatchRequest request) {
        return service.optimizeDispatch(request);
    }

    @PostMapping("/optimization/evacuation")
    public MaxFlowResult evacuation(@RequestBody BengaluruEvacuationRequest request) {
        return service.optimizeEvacuation(request);
    }
}
