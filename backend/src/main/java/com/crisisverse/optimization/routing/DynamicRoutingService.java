package com.crisisverse.optimization.routing;

import com.crisisverse.optimization.graph.WeightedGraph;
import java.util.Objects;

/**
 * Dynamic emergency routing facade supporting graph version validation,
 * vehicle accessibility, and route recalculation after closures.
 */
public final class DynamicRoutingService {
    private final DijkstraRouter dijkstraRouter = new DijkstraRouter();
    private final AStarRouter aStarRouter = new AStarRouter();

    public record DynamicRouteRequest(
            WeightedGraph graph,
            String expectedGraphVersion,
            String sourceNodeId,
            String targetNodeId,
            String vehicleType,
            String algorithm) {}

    public RouteSearchResult computeRoute(DynamicRouteRequest request) {
        Objects.requireNonNull(request, "DynamicRouteRequest must not be null.");
        WeightedGraph graph = Objects.requireNonNull(request.graph(), "Graph snapshot must not be null.");

        if (request.expectedGraphVersion() != null
                && !request.expectedGraphVersion().isBlank()
                && !request.expectedGraphVersion().equals(graph.getVersion())) {
            throw new IllegalStateException(
                    "Stale graph version: expected " + request.expectedGraphVersion()
                            + " but snapshot is " + graph.getVersion());
        }

        String algo = request.algorithm() == null ? "ASTAR" : request.algorithm().trim().toUpperCase();
        return switch (algo) {
            case "DIJKSTRA" -> dijkstraRouter.findShortestPath(
                    graph, request.sourceNodeId(), request.targetNodeId(), request.vehicleType());
            case "ASTAR", "A*" -> aStarRouter.findShortestPath(
                    graph, request.sourceNodeId(), request.targetNodeId(), request.vehicleType());
            default -> throw new IllegalArgumentException("Unsupported routing algorithm: " + request.algorithm());
        };
    }

    public boolean isExistingRouteStillValid(
            WeightedGraph updatedGraph, ListWrapper currentEdges, String vehicleType) {
        if (updatedGraph == null || currentEdges == null || currentEdges.edgeIds().isEmpty()) {
            return false;
        }
        for (String edgeId : currentEdges.edgeIds()) {
            var edge = updatedGraph.getEdges().get(edgeId);
            if (edge == null || !edge.isTraversable(vehicleType)) {
                return false;
            }
        }
        return true;
    }

    public record ListWrapper(java.util.List<String> edgeIds) {}
}
