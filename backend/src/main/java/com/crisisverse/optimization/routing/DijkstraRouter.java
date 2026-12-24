package com.crisisverse.optimization.routing;

import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.WeightedGraph;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Set;

/**
 * Weighted shortest-path solver using Dijkstra's algorithm with deterministic tie-breaking.
 * Time Complexity: O((V + E) log V) | Space Complexity: O(V).
 */
public final class DijkstraRouter {

    private record HeapEntry(String nodeId, double cost) {}

    private static final Comparator<HeapEntry> ENTRY_COMPARATOR =
            Comparator.comparingDouble(HeapEntry::cost).thenComparing(HeapEntry::nodeId);

    public RouteSearchResult findShortestPath(
            WeightedGraph graph, String sourceId, String targetId, String vehicleType) {
        return findShortestPath(graph, sourceId, targetId, vehicleType, false);
    }

    public RouteSearchResult findShortestPath(
            WeightedGraph graph,
            String sourceId,
            String targetId,
            String vehicleType,
            boolean useJavaPriorityQueue) {
        long startNs = System.nanoTime();
        if (graph == null) {
            throw new IllegalArgumentException("Graph must not be null.");
        }
        if (graph.getNode(sourceId) == null || graph.getNode(targetId) == null) {
            return new RouteSearchResult(
                    "DIJKSTRA",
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
                    "DIJKSTRA",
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

        Map<String, Double> dist = new HashMap<>();
        Map<String, Double> physicalDist = new HashMap<>();
        Map<String, String> prevNode = new HashMap<>();
        Map<String, String> prevEdge = new HashMap<>();
        Set<String> settled = new HashSet<>();

        dist.put(sourceId, 0.0);
        physicalDist.put(sourceId, 0.0);

        BinaryMinHeap<HeapEntry> customHeap = useJavaPriorityQueue ? null : new BinaryMinHeap<>(ENTRY_COMPARATOR);
        PriorityQueue<HeapEntry> jdkHeap = useJavaPriorityQueue ? new PriorityQueue<>(ENTRY_COMPARATOR) : null;
        if (useJavaPriorityQueue) {
            jdkHeap.add(new HeapEntry(sourceId, 0.0));
        } else {
            customHeap.insert(new HeapEntry(sourceId, 0.0));
        }

        int explored = 0;
        int relaxed = 0;

        while (!(useJavaPriorityQueue ? jdkHeap.isEmpty() : customHeap.isEmpty())) {
            HeapEntry current = useJavaPriorityQueue ? jdkHeap.poll() : customHeap.extractMin();
            String u = current.nodeId();
            if (!settled.add(u)) {
                continue;
            }
            explored++;

            if (u.equals(targetId)) {
                break;
            }

            double uDist = dist.get(u);
            for (GraphEdge edge : graph.getOutgoingEdges(u)) {
                if (!edge.isTraversable(vehicleType)) {
                    continue;
                }
                String v = edge.toNodeId();
                if (settled.contains(v)) {
                    continue;
                }
                double w = edge.effectiveCost();
                if (!Double.isFinite(w) || w < 0.0) {
                    throw new IllegalStateException("Invalid negative or non-finite edge cost on edge: " + edge.id());
                }
                double candidate = uDist + w;
                double existing = dist.getOrDefault(v, Double.POSITIVE_INFINITY);
                if (candidate < existing - 1e-12
                        || (Math.abs(candidate - existing) <= 1e-12
                                && u.compareTo(prevNode.getOrDefault(v, "~")) < 0)) {
                    dist.put(v, candidate);
                    physicalDist.put(v, physicalDist.get(u) + edge.distance());
                    prevNode.put(v, u);
                    prevEdge.put(v, edge.id());
                    relaxed++;
                    if (useJavaPriorityQueue) {
                        jdkHeap.add(new HeapEntry(v, candidate));
                    } else {
                        customHeap.insert(new HeapEntry(v, candidate));
                    }
                }
            }
        }

        double totalCost = dist.getOrDefault(targetId, Double.POSITIVE_INFINITY);
        if (!Double.isFinite(totalCost)) {
            return new RouteSearchResult(
                    "DIJKSTRA",
                    false,
                    List.of(),
                    List.of(),
                    0.0,
                    Double.POSITIVE_INFINITY,
                    explored,
                    relaxed,
                    0,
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

        return new RouteSearchResult(
                "DIJKSTRA",
                true,
                Collections.unmodifiableList(nodePath),
                Collections.unmodifiableList(edgePath),
                physicalDist.getOrDefault(targetId, 0.0),
                totalCost,
                explored,
                relaxed,
                0,
                System.nanoTime() - startNs,
                "Optimal weighted route found.");
    }
}
