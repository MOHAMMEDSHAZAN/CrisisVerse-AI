package com.crisisverse.optimization.routing;

import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.WeightedGraph;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Iterative BFS and DFS graph traversal, reachability, and connected-component analysis.
 * Time Complexity: O(V + E) | Space Complexity: O(V).
 */
public final class GraphTraversalAnalyzer {

    public record GraphAnalysisResult(
            String originNodeId,
            List<String> bfsReachableNodes,
            List<String> dfsTraversalOrder,
            List<List<String>> connectedComponents,
            List<String> reachableFacilities,
            List<String> isolatedNodes,
            long bfsTimeNanos,
            long dfsTimeNanos) {}

    public List<String> bfsReachable(WeightedGraph graph, String originNodeId, String vehicleType) {
        if (graph == null || graph.getNode(originNodeId) == null) {
            return List.of();
        }
        Set<String> visited = new LinkedHashSet<>();
        ArrayDeque<String> queue = new ArrayDeque<>();
        visited.add(originNodeId);
        queue.add(originNodeId);

        while (!queue.isEmpty()) {
            String u = queue.poll();
            for (GraphEdge edge : graph.getOutgoingEdges(u)) {
                if (!edge.isTraversable(vehicleType)) {
                    continue;
                }
                if (visited.add(edge.toNodeId())) {
                    queue.add(edge.toNodeId());
                }
            }
        }
        return List.copyOf(visited);
    }

    public List<String> dfsReachable(WeightedGraph graph, String originNodeId, String vehicleType) {
        if (graph == null || graph.getNode(originNodeId) == null) {
            return List.of();
        }
        Set<String> visited = new LinkedHashSet<>();
        ArrayDeque<String> stack = new ArrayDeque<>();
        stack.push(originNodeId);

        while (!stack.isEmpty()) {
            String u = stack.pop();
            if (!visited.add(u)) {
                continue;
            }
            List<GraphEdge> edges = graph.getOutgoingEdges(u);
            for (int i = edges.size() - 1; i >= 0; i--) {
                GraphEdge edge = edges.get(i);
                if (edge.isTraversable(vehicleType) && !visited.contains(edge.toNodeId())) {
                    stack.push(edge.toNodeId());
                }
            }
        }
        return List.copyOf(visited);
    }

    /**
     * Computes connected components (weakly connected when graph is directed).
     * Uses iterative DFS to avoid stack overflow on large graphs.
     */
    public List<List<String>> connectedComponents(WeightedGraph graph, String vehicleType) {
        if (graph == null) {
            return List.of();
        }
        Set<String> visited = new HashSet<>();
        List<List<String>> components = new ArrayList<>();

        for (String startId : graph.getNodes().keySet()) {
            if (visited.contains(startId)) {
                continue;
            }
            List<String> component = new ArrayList<>();
            ArrayDeque<String> stack = new ArrayDeque<>();
            stack.push(startId);
            while (!stack.isEmpty()) {
                String u = stack.pop();
                if (!visited.add(u)) {
                    continue;
                }
                component.add(u);
                for (GraphEdge edge : graph.getUndirectedEdges(u)) {
                    if (edge.isTraversable(vehicleType) && !visited.contains(edge.toNodeId())) {
                        stack.push(edge.toNodeId());
                    }
                }
            }
            Collections.sort(component);
            components.add(Collections.unmodifiableList(component));
        }
        return Collections.unmodifiableList(components);
    }

    public GraphAnalysisResult analyze(
            WeightedGraph graph, String originNodeId, String vehicleType, Set<String> facilityNodeIds) {
        long t0 = System.nanoTime();
        List<String> bfsNodes = bfsReachable(graph, originNodeId, vehicleType);
        long bfsNs = System.nanoTime() - t0;

        long t1 = System.nanoTime();
        List<String> dfsNodes = dfsReachable(graph, originNodeId, vehicleType);
        long dfsNs = System.nanoTime() - t1;

        List<List<String>> components = connectedComponents(graph, vehicleType);
        Set<String> bfsSet = new HashSet<>(bfsNodes);

        List<String> reachableFacilities = facilityNodeIds == null
                ? List.of()
                : facilityNodeIds.stream().filter(bfsSet::contains).sorted().toList();

        List<String> isolatedNodes = graph.getNodes().keySet().stream()
                .filter(id -> !bfsSet.contains(id))
                .sorted()
                .toList();

        return new GraphAnalysisResult(
                originNodeId,
                bfsNodes,
                dfsNodes,
                components,
                reachableFacilities,
                isolatedNodes,
                bfsNs,
                dfsNs);
    }
}
