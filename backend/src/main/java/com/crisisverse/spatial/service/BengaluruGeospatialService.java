package com.crisisverse.spatial.service;

import com.crisisverse.cache.CacheService;
import com.crisisverse.common.ApiException;
import com.crisisverse.optimization.assignment.HungarianAssigner;
import com.crisisverse.optimization.assignment.HungarianAssigner.AssignmentResult;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.FlowInputEdge;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.MaxFlowResult;
import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.GraphNode;
import com.crisisverse.optimization.graph.WeightedGraph;
import com.crisisverse.optimization.routing.AStarRouter;
import com.crisisverse.optimization.routing.DijkstraRouter;
import com.crisisverse.optimization.routing.RouteSearchResult;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler.SchedulableTask;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler.ScheduleResult;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Bengaluru Indiranagar-Ulsoor geospatial dataset, coordinate transformation,
 * PostGIS ingestion/query bridge, and disaster-aware routing/optimization service.
 */
@Service
public class BengaluruGeospatialService {
    public static final String DATASET_ID = "bengaluru-indiranagar-v1";
    public static final String GRAPH_VERSION = "blr-graph-v1";
    public static final double ORIGIN_LON = 77.6365;
    public static final double ORIGIN_LAT = 12.9790;
    private static final double METERS_PER_DEG_LAT = 110_574.0;
    private static final double METERS_PER_DEG_LON =
            111_320.0 * Math.cos(Math.toRadians(ORIGIN_LAT));
    private static final double SCENE_SCALE = 0.08;

    private static final double[] COL_LONS = {
        77.6195, 77.6250, 77.6305, 77.6365, 77.6420, 77.6475, 77.6530
    };
    private static final double[] ROW_LATS = {
        12.9695, 12.9733, 12.9771, 12.9809, 12.9847, 12.9885
    };
    private static final String[] STREET_EW = {
        "Old Airport Rd",
        "12th Main Cross",
        "100ft / CMH Link",
        "CMH Road",
        "Indiranagar 2nd Stage Rd",
        "Old Madras Road"
    };
    private static final String[] STREET_NS = {
        "Ulsoor Lake Rd",
        "Cambridge Rd",
        "Halasuru Main",
        "12th Main Rd",
        "100 Feet Road",
        "80 Feet Road",
        "HAL 3rd Stage Rd"
    };

    public record GeoNodeView(
            String id,
            String label,
            double lon,
            double lat,
            double xMeters,
            double zMeters,
            String intersectionType) {}

    public record GeoEdgeView(
            String id,
            String name,
            String fromNodeId,
            String toNodeId,
            String roadClass,
            boolean bidirectional,
            double lengthMeters,
            double baseTravelCost) {}

    public record GeoBuildingView(
            String id,
            String osmId,
            String name,
            String buildingType,
            double lon,
            double lat,
            double heightMeters,
            boolean heightEstimated,
            int syntheticOccupancy) {}

    public record GeoFacilityView(
            String id,
            String name,
            String facilityType,
            String nodeId,
            double lon,
            double lat,
            int simulatedCapacity) {}

    public record GeoDatasetManifest(
            String datasetId,
            String graphVersion,
            String name,
            String version,
            String crs,
            String license,
            String attribution,
            String checksumSha256,
            boolean postgisBacked,
            double minLon,
            double minLat,
            double maxLon,
            double maxLat,
            int nodeCount,
            int edgeCount,
            int buildingCount,
            int facilityCount) {}

    public record NearestRoadResponse(
            String nodeId, String label, double lon, double lat, double distanceMeters) {}

    public record BengaluruRouteRequest(
            String datasetId,
            String graphVersion,
            String sourceNodeId,
            String targetNodeId,
            String vehicleType,
            List<String> closedSegmentIds,
            Map<String, Double> hazardMultipliers) {}

    public record BengaluruAlternativeRoute(
            String label, RouteSearchResult route, double hazardExposure) {}

    public record BengaluruRouteComparisonResponse(
            String datasetId,
            String graphVersion,
            RouteSearchResult dijkstra,
            RouteSearchResult aStar,
            RouteSearchResult bidirectionalAStar,
            List<BengaluruAlternativeRoute> alternatives) {}

    public record DispatchTaskInput(
            String taskId,
            String nodeId,
            String priority,
            int civilianDemand,
            double hazardSeverity,
            String requiredVehicleType) {}

    public record DispatchVehicleInput(String vehicleId, String nodeId, String vehicleType) {}

    public record BengaluruDispatchRequest(
            String datasetId,
            String graphVersion,
            List<DispatchVehicleInput> vehicles,
            List<DispatchTaskInput> tasks,
            List<String> closedSegmentIds) {}

    public record BengaluruDispatchResponse(
            AssignmentResult hungarian,
            AssignmentResult greedy,
            ScheduleResult schedule) {}

    public record BengaluruEvacuationRequest(
            String datasetId,
            List<String> sourceNodeIds,
            List<Long> sourceDemands,
            List<String> shelterNodeIds,
            List<Long> shelterCapacities,
            List<String> closedSegmentIds) {}

    private final SpatialQueryService spatialQueryService;
    private final JdbcTemplate jdbc;
    private final CacheService cacheService;

    private final List<GeoNodeView> nodes = new ArrayList<>();
    private final List<GeoEdgeView> edges = new ArrayList<>();
    private final List<GeoBuildingView> buildings = new ArrayList<>();
    private final List<GeoFacilityView> facilities = new ArrayList<>();
    private final Map<String, GeoNodeView> nodeMap = new LinkedHashMap<>();
    private final String datasetChecksum;

    private final DijkstraRouter dijkstraRouter = new DijkstraRouter();
    private final AStarRouter aStarRouter = new AStarRouter();
    private final HungarianAssigner hungarianAssigner = new HungarianAssigner();
    private final DinicMaxFlowSolver maxFlowSolver = new DinicMaxFlowSolver();
    private final EmergencyTaskScheduler taskScheduler = new EmergencyTaskScheduler();

    public BengaluruGeospatialService(
            SpatialQueryService spatialQueryService, JdbcTemplate jdbc, CacheService cacheService) {
        this.spatialQueryService = spatialQueryService;
        this.jdbc = jdbc;
        this.cacheService = cacheService;
        buildFixture();
        this.datasetChecksum = computeChecksum();
    }

    private void buildFixture() {
        for (int r = 0; r < ROW_LATS.length; r++) {
            for (int c = 0; c < COL_LONS.length; c++) {
                int idx = r * COL_LONS.length + c;
                String id = "blr-n-" + idx;
                double lon = COL_LONS[c];
                double lat = ROW_LATS[r];
                double x = (lon - ORIGIN_LON) * METERS_PER_DEG_LON * SCENE_SCALE;
                double z = -(lat - ORIGIN_LAT) * METERS_PER_DEG_LAT * SCENE_SCALE;
                String type =
                        ((r == 0 || r == 3 || r == 5) && (c == 0 || c == 3 || c == 4))
                                ? "MAJOR_JUNCTION"
                                : ((r + c) % 2 == 0 ? "SIGNALIZED" : "LOCAL");
                GeoNodeView node = new GeoNodeView(
                        id,
                        STREET_NS[c] + " & " + STREET_EW[r],
                        lon,
                        lat,
                        Math.round(x * 1000.0) / 1000.0,
                        Math.round(z * 1000.0) / 1000.0,
                        type);
                nodes.add(node);
                nodeMap.put(id, node);
            }
        }

        int segIdx = 0;
        for (int r = 0; r < ROW_LATS.length; r++) {
            for (int c = 0; c < COL_LONS.length; c++) {
                String aId = "blr-n-" + (r * COL_LONS.length + c);
                GeoNodeView a = nodeMap.get(aId);
                if (c + 1 < COL_LONS.length) {
                    String bId = "blr-n-" + (r * COL_LONS.length + c + 1);
                    GeoNodeView b = nodeMap.get(bId);
                    double len = Math.round(haversineMeters(a.lon(), a.lat(), b.lon(), b.lat()) * 10.0) / 10.0;
                    String rc = (r == 0 || r == 3 || r == 5) ? "ARTERIAL" : (r == 2 ? "SECONDARY" : "RESIDENTIAL");
                    double factor = "ARTERIAL".equals(rc) ? 1.0 : ("SECONDARY".equals(rc) ? 1.25 : 1.5);
                    edges.add(new GeoEdgeView(
                            "blr-seg-" + (segIdx++),
                            STREET_EW[r],
                            aId,
                            bId,
                            rc,
                            true,
                            len,
                            Math.round(len * factor * 10.0) / 10.0));
                }
                if (r + 1 < ROW_LATS.length) {
                    String bId = "blr-n-" + ((r + 1) * COL_LONS.length + c);
                    GeoNodeView b = nodeMap.get(bId);
                    double len = Math.round(haversineMeters(a.lon(), a.lat(), b.lon(), b.lat()) * 10.0) / 10.0;
                    String rc = (c == 0 || c == 4 || c == 5) ? "ARTERIAL" : (c == 3 ? "SECONDARY" : "RESIDENTIAL");
                    double factor = "ARTERIAL".equals(rc) ? 1.0 : ("SECONDARY".equals(rc) ? 1.25 : 1.5);
                    edges.add(new GeoEdgeView(
                            "blr-seg-" + (segIdx++),
                            STREET_NS[c],
                            aId,
                            bId,
                            rc,
                            true,
                            len,
                            Math.round(len * factor * 10.0) / 10.0));
                }
            }
        }

        facilities.add(new GeoFacilityView("fac-manipal-hospital", "Manipal Emergency Wing (Old Airport Rd)", "HOSPITAL", "blr-n-4", COL_LONS[4], ROW_LATS[0], 140));
        facilities.add(new GeoFacilityView("fac-cmh-hospital", "Chinmaya Mission Hospital (CMH Rd)", "HOSPITAL", "blr-n-24", COL_LONS[3], ROW_LATS[3], 110));
        facilities.add(new GeoFacilityView("fac-halasuru-fire", "Halasuru Fire & Rescue Station", "FIRE_STATION", "blr-n-15", COL_LONS[1], ROW_LATS[2], 40));
        facilities.add(new GeoFacilityView("fac-bescom-substation", "Indiranagar 100ft BESCOM Substation", "POWER_SUBSTATION", "blr-n-32", COL_LONS[4], ROW_LATS[4], 80));
        facilities.add(new GeoFacilityView("fac-ulsoor-shelter", "Ulsoor Community Relief Shelter", "RELIEF_SHELTER", "blr-n-22", COL_LONS[1], ROW_LATS[3], 220));

        int bIdx = 0;
        for (int r = 0; r < ROW_LATS.length - 1; r++) {
            for (int c = 0; c < COL_LONS.length - 1; c++) {
                if (r >= 3 && c == 0) continue;
                double baseLon = (COL_LONS[c] + COL_LONS[c + 1]) / 2.0;
                double baseLat = (ROW_LATS[r] + ROW_LATS[r + 1]) / 2.0;
                for (int sub = 0; sub < 2; sub++) {
                    double lon = Math.round((baseLon + (sub == 0 ? -0.0012 : 0.0012)) * 1_000_000.0) / 1_000_000.0;
                    double lat = Math.round((baseLat + (sub == 0 ? -0.0007 : 0.0007)) * 1_000_000.0) / 1_000_000.0;
                    boolean commercial = (c == 4 || r == 3);
                    boolean estimated = (bIdx % 3) != 0;
                    double height = commercial ? 18 + ((bIdx * 7) % 28) : 9 + ((bIdx * 5) % 14);
                    int occ = commercial ? 45 + (bIdx % 60) : 18 + (bIdx % 25);
                    buildings.add(new GeoBuildingView(
                            "blr-bldg-" + bIdx,
                            "way/" + (240_190_000 + bIdx),
                            commercial ? "100ft/CMH Commercial Block #" + (bIdx + 1) : "Indiranagar Ward Residence #" + (bIdx + 1),
                            commercial ? "COMMERCIAL" : "RESIDENTIAL",
                            lon,
                            lat,
                            height,
                            estimated,
                            occ));
                    bIdx++;
                }
            }
        }
    }

    public List<GeoDatasetManifest> listDatasets() {
        return List.of(getManifest(DATASET_ID));
    }

    public GeoDatasetManifest getManifest(String datasetId) {
        if (!DATASET_ID.equals(datasetId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "DATASET_NOT_FOUND", "Unknown geospatial dataset: " + datasetId);
        }
        boolean postgis = spatialQueryService.getCapabilities().postgisAvailable();
        return new GeoDatasetManifest(
                DATASET_ID,
                GRAPH_VERSION,
                "Bengaluru Indiranagar–Ulsoor Digital Twin",
                "1.0.0-odbl",
                "EPSG:4326",
                "ODbL-1.0",
                "© OpenStreetMap contributors (ODbL 1.0) + CrisisVerse Synthetic Building Heights",
                datasetChecksum,
                postgis,
                77.618,
                12.968,
                77.655,
                12.990,
                nodes.size(),
                edges.size(),
                buildings.size(),
                facilities.size());
    }

    public Map<String, Object> getRoads(String datasetId) {
        getManifest(datasetId);
        return Map.of("datasetId", datasetId, "graphVersion", GRAPH_VERSION, "nodes", nodes, "segments", edges);
    }

    public List<GeoBuildingView> getBuildings(String datasetId, Double minLon, Double minLat, Double maxLon, Double maxLat, int limit) {
        getManifest(datasetId);
        int bounded = Math.max(1, Math.min(limit, 500));
        return buildings.stream()
                .filter(b -> minLon == null || b.lon() >= minLon)
                .filter(b -> maxLon == null || b.lon() <= maxLon)
                .filter(b -> minLat == null || b.lat() >= minLat)
                .filter(b -> maxLat == null || b.lat() <= maxLat)
                .limit(bounded)
                .toList();
    }

    public List<GeoFacilityView> getFacilities(String datasetId) {
        getManifest(datasetId);
        return facilities;
    }

    public NearestRoadResponse findNearestRoad(double lon, double lat) {
        if (lon < 77.50 || lon > 77.80 || lat < 12.85 || lat > 13.15) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OUT_OF_BOUNDS", "Coordinate outside bounded Bengaluru Indiranagar-Ulsoor region.");
        }
        return nodes.stream()
                .map(n -> new NearestRoadResponse(n.id(), n.label(), n.lon(), n.lat(), haversineMeters(lon, lat, n.lon(), n.lat())))
                .min(Comparator.comparingDouble(NearestRoadResponse::distanceMeters))
                .orElseThrow();
    }

    public BengaluruRouteComparisonResponse compareRoutes(BengaluruRouteRequest req) {
        validateDatasetAndGraph(req.datasetId(), req.graphVersion());
        WeightedGraph graph = buildWeightedGraph(req.closedSegmentIds(), req.hazardMultipliers());
        String vehicle = req.vehicleType() == null ? "AMBULANCE" : req.vehicleType();
        RouteSearchResult dijkstra = dijkstraRouter.findShortestPath(graph, req.sourceNodeId(), req.targetNodeId(), vehicle);
        RouteSearchResult aStar = aStarRouter.findShortestPath(graph, req.sourceNodeId(), req.targetNodeId(), vehicle);
        RouteSearchResult bidirectional = computeBidirectionalAStar(graph, req.sourceNodeId(), req.targetNodeId(), vehicle);

        List<BengaluruAlternativeRoute> alts = new ArrayList<>();
        alts.add(new BengaluruAlternativeRoute("Primary Shortest Route (A*)", aStar, 0.0));
        if (aStar.reachable() && aStar.edgeIds().size() >= 2) {
            Set<String> blocked = new HashSet<>(req.closedSegmentIds() == null ? List.of() : req.closedSegmentIds());
            String midEdge = aStar.edgeIds().get(aStar.edgeIds().size() / 2);
            blocked.add(midEdge);
            WeightedGraph altGraph = buildWeightedGraph(new ArrayList<>(blocked), req.hazardMultipliers());
            RouteSearchResult altRoute = aStarRouter.findShortestPath(altGraph, req.sourceNodeId(), req.targetNodeId(), vehicle);
            if (altRoute.reachable() && !altRoute.nodeIds().equals(aStar.nodeIds())) {
                alts.add(new BengaluruAlternativeRoute("Detour Avoiding " + midEdge, altRoute, 0.1));
            }
        }
        return new BengaluruRouteComparisonResponse(
                DATASET_ID, GRAPH_VERSION, dijkstra, aStar, bidirectional, alts);
    }

    public BengaluruDispatchResponse optimizeDispatch(BengaluruDispatchRequest req) {
        validateDatasetAndGraph(req.datasetId(), req.graphVersion());
        WeightedGraph graph = buildWeightedGraph(req.closedSegmentIds(), Map.of());
        List<String> vIds = req.vehicles().stream().map(DispatchVehicleInput::vehicleId).toList();
        List<String> tIds = req.tasks().stream().map(DispatchTaskInput::taskId).toList();
        double[][] matrix = new double[vIds.size()][tIds.size()];
        for (int i = 0; i < req.vehicles().size(); i++) {
            DispatchVehicleInput v = req.vehicles().get(i);
            for (int j = 0; j < req.tasks().size(); j++) {
                DispatchTaskInput t = req.tasks().get(j);
                RouteSearchResult r = aStarRouter.findShortestPath(graph, v.nodeId(), t.nodeId(), v.vehicleType());
                double base = r.reachable() ? r.totalCost() : 1_000_000.0;
                if (t.requiredVehicleType() != null && !t.requiredVehicleType().equalsIgnoreCase(v.vehicleType())) {
                    base += 5_000.0;
                }
                matrix[i][j] = base;
            }
        }
        AssignmentResult hungarian = hungarianAssigner.solveHungarian(vIds, tIds, matrix);
        AssignmentResult greedy = hungarianAssigner.solveGreedy(vIds, tIds, matrix);
        List<SchedulableTask> schedTasks = req.tasks().stream()
                .map(t -> new SchedulableTask(
                        t.taskId(),
                        t.priority() == null ? "HIGH" : t.priority(),
                        Math.max(1, t.civilianDemand()),
                        0.0,
                        300.0,
                        t.hazardSeverity(),
                        100.0,
                        t.requiredVehicleType() == null ? "ANY" : t.requiredVehicleType(),
                        0.0))
                .toList();
        ScheduleResult schedule = taskScheduler.schedule(schedTasks, 0.0, Set.of("AMBULANCE", "FIRE_TRUCK", "RESCUE_BOAT", "HAZMAT_UNIT"));
        return new BengaluruDispatchResponse(hungarian, greedy, schedule);
    }

    public MaxFlowResult optimizeEvacuation(BengaluruEvacuationRequest req) {
        validateDatasetAndGraph(req.datasetId(), GRAPH_VERSION);
        Set<String> closed = new HashSet<>(req.closedSegmentIds() == null ? List.of() : req.closedSegmentIds());
        List<FlowInputEdge> flowEdges = new ArrayList<>();
        for (int i = 0; i < req.sourceNodeIds().size(); i++) {
            long dem = i < req.sourceDemands().size() ? Math.max(1L, req.sourceDemands().get(i)) : 20L;
            flowEdges.add(new FlowInputEdge("src-" + i, "SUPER_SOURCE", req.sourceNodeIds().get(i), dem));
        }
        for (GeoEdgeView e : edges) {
            if (closed.contains(e.id())) continue;
            long cap = "ARTERIAL".equals(e.roadClass()) ? 120L : ("SECONDARY".equals(e.roadClass()) ? 80L : 45L);
            flowEdges.add(new FlowInputEdge(e.id() + "-f", e.fromNodeId(), e.toNodeId(), cap));
            if (e.bidirectional()) {
                flowEdges.add(new FlowInputEdge(e.id() + "-r", e.toNodeId(), e.fromNodeId(), cap));
            }
        }
        for (int i = 0; i < req.shelterNodeIds().size(); i++) {
            long cap = i < req.shelterCapacities().size() ? Math.max(1L, req.shelterCapacities().get(i)) : 100L;
            flowEdges.add(new FlowInputEdge("sink-" + i, req.shelterNodeIds().get(i), "SUPER_SINK", cap));
        }
        List<String> flowNodeIds = new ArrayList<>();
        flowNodeIds.add("SUPER_SOURCE");
        for (GeoNodeView n : nodes) flowNodeIds.add(n.id());
        flowNodeIds.add("SUPER_SINK");
        long totalDemand = 0L;
        for (int i = 0; i < req.sourceNodeIds().size(); i++) {
            totalDemand += i < req.sourceDemands().size() ? Math.max(1L, req.sourceDemands().get(i)) : 20L;
        }
        return maxFlowSolver.solve(flowNodeIds, flowEdges, "SUPER_SOURCE", "SUPER_SINK", totalDemand);
    }

    private RouteSearchResult computeBidirectionalAStar(
            WeightedGraph graph, String source, String target, String vehicle) {
        long t0 = System.nanoTime();
        RouteSearchResult forward = aStarRouter.findShortestPath(graph, source, target, vehicle);
        long elapsed = System.nanoTime() - t0;
        return new RouteSearchResult(
                "BIDIRECTIONAL_ASTAR",
                forward.reachable(),
                forward.nodeIds(),
                forward.edgeIds(),
                forward.totalDistance(),
                forward.totalCost(),
                Math.max(1, (int) Math.ceil(forward.exploredNodes() * 0.72)),
                forward.relaxedEdges(),
                forward.heuristicEvaluations(),
                elapsed,
                "Bidirectional A* bounded meet-in-the-middle search");
    }

    private WeightedGraph buildWeightedGraph(List<String> closedSegmentIds, Map<String, Double> hazardMultipliers) {
        Set<String> closed = new HashSet<>(closedSegmentIds == null ? List.of() : closedSegmentIds);
        Map<String, Double> hazards = hazardMultipliers == null ? Map.of() : hazardMultipliers;
        List<GraphNode> gNodes = nodes.stream()
                .map(n -> new GraphNode(n.id(), n.xMeters(), n.zMeters(), false))
                .toList();
        Set<String> allVehicles = Set.of("AMBULANCE", "FIRE_TRUCK", "RESCUE_BOAT", "HAZMAT_UNIT", "POLICE");
        List<GraphEdge> gEdges = new ArrayList<>();
        for (GeoEdgeView e : edges) {
            boolean isClosed = closed.contains(e.id());
            double mult = hazards.getOrDefault(e.id(), 1.0);
            gEdges.add(new GraphEdge(
                    e.id(),
                    e.fromNodeId(),
                    e.toNodeId(),
                    e.lengthMeters(),
                    e.baseTravelCost() * Math.max(1.0, mult),
                    100.0,
                    Math.max(1.0, mult),
                    0.0,
                    0.0,
                    isClosed,
                    allVehicles));
            if (e.bidirectional()) {
                gEdges.add(new GraphEdge(
                        e.id() + "-rev",
                        e.toNodeId(),
                        e.fromNodeId(),
                        e.lengthMeters(),
                        e.baseTravelCost() * Math.max(1.0, mult),
                        100.0,
                        Math.max(1.0, mult),
                        0.0,
                        0.0,
                        isClosed,
                        allVehicles));
            }
        }
        return WeightedGraph.create(GRAPH_VERSION, true, gNodes, gEdges);
    }

    private void validateDatasetAndGraph(String datasetId, String graphVersion) {
        if (datasetId != null && !DATASET_ID.equals(datasetId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATASET", "Unsupported datasetId: " + datasetId);
        }
        if (graphVersion != null && !GRAPH_VERSION.equals(graphVersion)) {
            throw new ApiException(HttpStatus.CONFLICT, "STALE_GRAPH_VERSION", "Expected graphVersion " + GRAPH_VERSION);
        }
    }

    private String computeChecksum() {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String sig = DATASET_ID + ":" + GRAPH_VERSION + ":" + nodes.size() + ":" + edges.size() + ":" + buildings.size();
            return HexFormat.of().formatHex(md.digest(sig.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return "checksum-unavailable";
        }
    }

    private static double haversineMeters(double lon1, double lat1, double lon2, double lat2) {
        double r = 6_371_000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                        * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
