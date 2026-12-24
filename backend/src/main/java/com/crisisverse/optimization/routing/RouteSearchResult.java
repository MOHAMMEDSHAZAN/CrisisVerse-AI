package com.crisisverse.optimization.routing;

import java.util.List;

/**
 * Immutable result of a shortest-path routing query.
 */
public record RouteSearchResult(
        String algorithm,
        boolean reachable,
        List<String> nodeIds,
        List<String> edgeIds,
        double totalDistance,
        double totalCost,
        int exploredNodes,
        int relaxedEdges,
        int heuristicEvaluations,
        long executionTimeNanos,
        String reason) {}
