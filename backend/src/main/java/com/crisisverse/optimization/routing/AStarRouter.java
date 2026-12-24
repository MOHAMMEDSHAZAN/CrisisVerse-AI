package com.crisisverse.optimization.routing;

import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.GraphNode;
import com.crisisverse.optimization.graph.WeightedGraph;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * A* shortest-path solver using an admissible Euclidean heuristic when valid,
 * falling back to zero heuristic otherwise to guarantee optimality.
 * Time Complexity: O((V + E) log V) | Space Complexity: O(V).
 */
public final class AStarRouter {

    private record AStarEntry(String nodeId, double fScore, double gScore) {}

    private static final Comparator<AStarEntry> ENTRY_COMPARATOR = Comparator.comparingDouble(AStarEntry::fScore)
            .thenComparingDouble(AStarEntry::gScore)
            .thenComparing(AStarEntry::nodeId);

    public RouteSearchResult findShortestPath(
            WeightedGraph graph, String sourceId, String targetId, String vehicleType) {
        long startNs = System.nanoTime();
        if (graph == null) {
            throw new IllegalArgumentException("Graph must not be null.");
        }
        GraphNode source = graph.getNode(sourceId);
        GraphNode target = graph.getNode(targetId);
        if (source == null || target == null) {
            return new RouteSearchResult(
                    "ASTAR",
                    false,
                    List.of(),
                    List.of(),
                    0.0,
                    Double.POSITIVE_INFINITY,
                    0,
                    0,
                    0,
                    System.nanoTime() - startNs,
                    "Source or target node does not exist in graph.");
        }

        if (sourceId.equals(targetId)) {
            return new RouteSearchResult(
                    "ASTAR",
                    true,
                    List.of(sourceId),
                    List.of(),
                    0.0,
                    0.0,
                    1,
                    0,
                    0,
                    System.nanoTime() - startNs,
                    "Source and target are identical.");
        }

        boolean useEuclidean = graph.isEuclideanAdmissible();
        Map<String, Double> gScore = new HashMap<>();
        Map<String, Double> physicalDist = new HashMap<>();
        Map<String, String> prevNode = new HashMap<>();
        Map<String, String> prevEdge = new HashMap<>();
        Set<String> closedSet = new HashSet<>();

        gScore.put(sourceId, 0.0);
        physicalDist.put(sourceId, 0.0);

        BinaryMinHeap<AStarEntry> openHeap = new BinaryMinHeap<>(ENTRY_COMPARATOR);
        int heuristicEvaluations = 0;
        double h0 = useEuclidean ? euclidean(source, target) : 0.0;
        if (useEuclidean) heuristicEvaluations++;
        openHeap.insert(new AStarEntry(sourceId, h0, 0.0));

        int explored = 0;
        int relaxed = 0;

        while (!openHeap.isEmpty()) {
            AStarEntry current = openHeap.extractMin();
            String u = current.nodeId();
            if (!closedSet.add(u)) {
                continue;
            }
            explored++;

            if (u.equals(targetId)) {
                break;
            }

            double uG = gScore.get(u);
            for (GraphEdge edge : graph.getOutgoingEdges(u)) {
                if (!edge.isTraversable(vehicleType)) {
                    continue;
                }
                String v = edge.toNodeId();
                if (closedSet.contains(v)) {
                    continue;
                }
                double w = edge.effectiveCost();
                if (!Double.isFinite(w) || w < 0.0) {
                    throw new IllegalStateException("Invalid negative or non-finite edge cost on edge: " + edge.id());
                }
                double candidateG = uG + w;
                double existingG = gScore.getOrDefault(v, Double.POSITIVE_INFINITY);
                if (candidateG < existingG - 1e-12
                        || (Math.abs(candidateG - existingG) <= 1e-12
                                && u.compareTo(prevNode.getOrDefault(v, "~")) < 0)) {
                    gScore.put(v, candidateG);
                    physicalDist.put(v, physicalDist.get(u) + edge.distance());
                    prevNode.put(v, u);
                    prevEdge.put(v, edge.id());
                    relaxed++;
                    double h = useEuclidean ? euclidean(graph.getNode(v), target) : 0.0;
                    if (useEuclidean) heuristicEvaluations++;
                    openHeap.insert(new AStarEntry(v, candidateG + h, candidateG));
                }
            }
        }

        double totalCost = gScore.getOrDefault(targetId, Double.POSITIVE_INFINITY);
        if (!Double.isFinite(totalCost)) {
            return new RouteSearchResult(
                    "ASTAR",
                    false,
                    List.of(),
                    List.of(),
                    0.0,
                    Double.POSITIVE_INFINITY,
                    explored,
                    relaxed,
                    heuristicEvaluations,
                    System.nanoTime() - startNs,
                    "No traversable path exists from " + sourceId + " to " + targetId + ".");
        }

        List<String> nodePath = new ArrayList<>();
        List<String> edgePath = new ArrayList<>();
        String curr = targetId;
        while (curr != null) {
            nodePath.add(curr);
            String e = prevEdge.get(curr);
            if (e != null) {
                edgePath.add(e);
            }
            curr = prevNode.get(curr);
        }
        Collections.reverse(nodePath);
        Collections.reverse(edgePath);

        String note = useEuclidean
                ? "Optimal route found with admissible Euclidean heuristic."
                : "Optimal route found with zero-heuristic fallback (edge weights < Euclidean distance).";
        return new RouteSearchResult(
                "ASTAR",
                true,
                Collections.unmodifiableList(nodePath),
                Collections.unmodifiableList(edgePath),
                physicalDist.getOrDefault(targetId, 0.0),
                totalCost,
                explored,
                relaxed,
                heuristicEvaluations,
                System.nanoTime() - startNs,
                note);
    }

    private static double euclidean(GraphNode a, GraphNode b) {
        return Math.hypot(a.x() - b.x(), a.y() - b.y());
    }
}
