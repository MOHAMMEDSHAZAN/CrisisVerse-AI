package com.crisisverse.optimization.dependency;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Directed infrastructure dependency analyzer supporting Kahn's topological sort,
 * explicit cycle detection, and downstream failure propagation.
 * Complexity: O(V + E).
 */
public final class InfrastructureDependencyAnalyzer {

    public record DependencyNode(String id, String type, boolean failed) {}

    public record DependencyEdge(String providerId, String dependentId) {}

    public record ImpactChain(String failedRootId, List<String> directDependents, List<String> indirectDependents) {}

    public record DependencyAnalysisResult(
            boolean validDag,
            List<String> topologicalOrder,
            List<String> cycleNodes,
            List<String> allAffectedNodes,
            List<ImpactChain> impactChains,
            long executionTimeNanos) {}

    public DependencyAnalysisResult analyze(List<DependencyNode> nodes, List<DependencyEdge> edges) {
        long startNs = System.nanoTime();
        if (nodes == null || nodes.isEmpty()) {
            throw new IllegalArgumentException("Infrastructure nodes must not be empty.");
        }

        Map<String, DependencyNode> nodeMap = new LinkedHashMap<>();
        Map<String, List<String>> adj = new LinkedHashMap<>();
        Map<String, Integer> inDegree = new HashMap<>();

        for (DependencyNode n : nodes) {
            if (n.id() == null || n.id().isBlank()) {
                throw new IllegalArgumentException("Infrastructure node id must not be blank.");
            }
            if (nodeMap.putIfAbsent(n.id(), n) != null) {
                throw new IllegalArgumentException("Duplicate infrastructure node id: " + n.id());
            }
            adj.put(n.id(), new ArrayList<>());
            inDegree.put(n.id(), 0);
        }

        if (edges != null) {
            for (DependencyEdge e : edges) {
                if (!nodeMap.containsKey(e.providerId()) || !nodeMap.containsKey(e.dependentId())) {
                    throw new IllegalArgumentException(
                            "Dependency edge references unknown node: " + e.providerId() + " -> " + e.dependentId());
                }
                adj.get(e.providerId()).add(e.dependentId());
                inDegree.merge(e.dependentId(), 1, Integer::sum);
            }
        }

        // Kahn's topological sort
        ArrayDeque<String> queue = new ArrayDeque<>();
        for (String id : nodeMap.keySet()) {
            if (inDegree.get(id) == 0) {
                queue.add(id);
            }
        }

        List<String> topoOrder = new ArrayList<>();
        while (!queue.isEmpty()) {
            String u = queue.poll();
            topoOrder.add(u);
            for (String v : adj.get(u)) {
                int next = inDegree.get(v) - 1;
                inDegree.put(v, next);
                if (next == 0) {
                    queue.add(v);
                }
            }
        }

        boolean validDag = topoOrder.size() == nodeMap.size();
        List<String> cycleNodes = new ArrayList<>();
        if (!validDag) {
            for (String id : nodeMap.keySet()) {
                if (inDegree.get(id) > 0) {
                    cycleNodes.add(id);
                }
            }
            Collections.sort(cycleNodes);
            topoOrder = List.of();
        }

        // Failure propagation via BFS from failed nodes
        Set<String> allAffected = new LinkedHashSet<>();
        List<ImpactChain> chains = new ArrayList<>();
        for (DependencyNode n : nodeMap.values()) {
            if (!n.failed()) {
                continue;
            }
            allAffected.add(n.id());
            List<String> direct = new ArrayList<>(adj.get(n.id()));
            Collections.sort(direct);

            Set<String> visited = new LinkedHashSet<>();
            ArrayDeque<String> q = new ArrayDeque<>();
            visited.add(n.id());
            q.add(n.id());
            Set<String> indirect = new LinkedHashSet<>();

            while (!q.isEmpty()) {
                String u = q.poll();
                for (String v : adj.get(u)) {
                    allAffected.add(v);
                    if (visited.add(v)) {
                        q.add(v);
                        if (!direct.contains(v) && !v.equals(n.id())) {
                            indirect.add(v);
                        }
                    }
                }
            }
            chains.add(new ImpactChain(n.id(), List.copyOf(direct), List.copyOf(indirect)));
        }

        return new DependencyAnalysisResult(
                validDag,
                List.copyOf(topoOrder),
                List.copyOf(cycleNodes),
                List.copyOf(allAffected),
                List.copyOf(chains),
                System.nanoTime() - startNs);
    }
}
