package com.crisisverse.spatial.service;

import com.crisisverse.common.ApiException;
import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.GraphNode;
import com.crisisverse.optimization.graph.WeightedGraph;
import com.crisisverse.optimization.routing.AStarRouter;
import com.crisisverse.optimization.routing.DijkstraRouter;
import com.crisisverse.optimization.routing.RouteSearchResult;
import com.crisisverse.spatial.dto.SpatialDtos.DisasterImpactRequest;
import com.crisisverse.spatial.dto.SpatialDtos.DisasterImpactView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialDatasetView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRoadNodeView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRoadSegmentView;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRouteRequest;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialRouteResponse;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Adapts PostGIS spatial road networks and disaster zone intersections into
 * the pure-Java WeightedGraph model for Dijkstra / A* routing.
 */
@Service
public class SpatialGraphAdapter {
    private final SpatialQueryService spatialQueryService;
    private final JdbcTemplate jdbc;
    private final DijkstraRouter dijkstraRouter = new DijkstraRouter();
    private final AStarRouter aStarRouter = new AStarRouter();

    public SpatialGraphAdapter(SpatialQueryService spatialQueryService, JdbcTemplate jdbc) {
        this.spatialQueryService = spatialQueryService;
        this.jdbc = jdbc;
    }

    public SpatialRouteResponse computeSpatialRoute(String userId, SpatialRouteRequest req) {
        spatialQueryService.requirePostgis();
        SpatialDatasetView dataset = spatialQueryService.requireDataset(req.datasetId());

        List<SpatialRoadNodeView> nodes = spatialQueryService.listRoadNodes(
                req.datasetId(), null, null, null, null, 200);
        List<SpatialRoadSegmentView> segments = spatialQueryService.listRoadSegments(
                req.datasetId(), null, null, null, null, 200);

        Set<String> closedSegments = new HashSet<>();
        if (req.disasterZoneId() != null && !req.disasterZoneId().isBlank()) {
            DisasterImpactView impact = spatialQueryService.analyzeDisasterZoneImpact(
                    userId, new DisasterImpactRequest(req.datasetId(), req.disasterZoneId(), true));
            closedSegments.addAll(impact.affectedRoadSegmentIds());
        }

        // Map lon/lat to scaled coordinates (degrees) while WeightedGraph checks admissibility automatically:
        // if edge weights are modeled costs or meters != Euclidean degrees, AStarRouter safely falls back to h=0.
        List<GraphNode> graphNodes = nodes.stream()
                .map(n -> new GraphNode(n.id(), n.lon(), n.lat(), false))
                .toList();

        List<GraphEdge> graphEdges = new java.util.ArrayList<>();
        for (SpatialRoadSegmentView s : segments) {
            boolean closed = !s.accessible() || closedSegments.contains(s.id());
            double cost = req.optimizeByTravelCost() ? s.baseTravelCost() : s.lengthMeters();
            graphEdges.add(new GraphEdge(
                    s.id(),
                    s.fromNodeId(),
                    s.toNodeId(),
                    cost,
                    s.baseTravelCost(),
                    20.0,
                    1.0,
                    0.0,
                    0.0,
                    closed,
                    Set.of()));
            if (s.bidirectional()) {
                graphEdges.add(new GraphEdge(
                        s.id() + "_rev",
                        s.toNodeId(),
                        s.fromNodeId(),
                        cost,
                        s.baseTravelCost(),
                        20.0,
                        1.0,
                        0.0,
                        0.0,
                        closed,
                        Set.of()));
            }
        }

        WeightedGraph graph = WeightedGraph.create(dataset.version(), true, graphNodes, graphEdges);
        String algo = req.algorithm() == null ? "DIJKSTRA" : req.algorithm().trim().toUpperCase();
        RouteSearchResult res = switch (algo) {
            case "DIJKSTRA" -> dijkstraRouter.findShortestPath(graph, req.fromNodeId(), req.toNodeId(), null);
            case "ASTAR", "A*" -> aStarRouter.findShortestPath(graph, req.fromNodeId(), req.toNodeId(), null);
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ALGORITHM", "Use DIJKSTRA or ASTAR.");
        };

        List<String> cleanSegIds = res.edgeIds().stream()
                .map(id -> id.endsWith("_rev") ? id.substring(0, id.length() - 4) : id)
                .toList();

        String routeGeoJson = "{\"type\":\"LineString\",\"coordinates\":[]}";
        if (res.reachable() && !res.nodeIds().isEmpty()) {
            var nodeMap = nodes.stream().collect(java.util.stream.Collectors.toMap(SpatialRoadNodeView::id, n -> n));
            String coords = res.nodeIds().stream()
                    .map(id -> {
                        var n = nodeMap.get(id);
                        return "[" + n.lon() + "," + n.lat() + "]";
                    })
                    .collect(java.util.stream.Collectors.joining(","));
            routeGeoJson = "{\"type\":\"LineString\",\"coordinates\":[" + coords + "]}";
        }

        double totalMeters = 0.0;
        var segMap = segments.stream().collect(java.util.stream.Collectors.toMap(SpatialRoadSegmentView::id, s -> s));
        for (String sid : cleanSegIds) {
            var s = segMap.get(sid);
            if (s != null) totalMeters += s.lengthMeters();
        }

        return new SpatialRouteResponse(
                dataset.id(),
                dataset.version(),
                res.algorithm(),
                res.reachable(),
                res.nodeIds(),
                cleanSegIds,
                Math.round(totalMeters * 100.0) / 100.0,
                res.reachable() ? res.totalCost() : 0.0,
                res.exploredNodes(),
                res.executionTimeNanos(),
                routeGeoJson,
                res.reason());
    }
}
