package com.crisisverse.optimization.graph;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Immutable weighted graph snapshot backed by deterministic adjacency lists.
 * Memory Complexity: O(V + E).
 */
public final class WeightedGraph {
    private static final int DEFAULT_MAX_NODES = 20_000;
    private static final int DEFAULT_MAX_EDGES = 80_000;

    private final String version;
    private final boolean directed;
    private final Map<String, GraphNode> nodes;
    private final Map<String, GraphEdge> edges;
    private final Map<String, List<GraphEdge>> adjacency;
    private final Map<String, List<GraphEdge>> undirectedAdjacency;
    private final boolean euclideanAdmissible;

    private WeightedGraph(
            String version,
            boolean directed,
            Map<String, GraphNode> nodes,
            Map<String, GraphEdge> edges,
            Map<String, List<GraphEdge>> adjacency,
            Map<String, List<GraphEdge>> undirectedAdjacency,
            boolean euclideanAdmissible) {
        this.version = version;
        this.directed = directed;
        this.nodes = nodes;
        this.edges = edges;
        this.adjacency = adjacency;
        this.undirectedAdjacency = undirectedAdjacency;
        this.euclideanAdmissible = euclideanAdmissible;
    }

    public static WeightedGraph create(
            String version, boolean directed, List<GraphNode> nodeList, List<GraphEdge> edgeList) {
        return create(version, directed, nodeList, edgeList, DEFAULT_MAX_NODES, DEFAULT_MAX_EDGES);
    }

    public static WeightedGraph create(
            String version,
            boolean directed,
            List<GraphNode> nodeList,
            List<GraphEdge> edgeList,
            int maxNodes,
            int maxEdges) {
        if (nodeList == null || nodeList.isEmpty()) {
            throw new IllegalArgumentException("Graph must contain at least one node.");
        }
        if (nodeList.size() > maxNodes) {
            throw new IllegalArgumentException("Graph node count exceeds limit: " + maxNodes);
        }
        if (edgeList != null && edgeList.size() > maxEdges) {
            throw new IllegalArgumentException("Graph edge count exceeds limit: " + maxEdges);
        }

        Map<String, GraphNode> nodeMap = new LinkedHashMap<>();
        List<GraphNode> sortedNodes = new ArrayList<>(nodeList);
        sortedNodes.sort(Comparator.comparing(GraphNode::id));
        for (GraphNode node : sortedNodes) {
            if (nodeMap.putIfAbsent(node.id(), node) != null) {
                throw new IllegalArgumentException("Duplicate node id: " + node.id());
            }
        }

        Map<String, List<GraphEdge>> adj = new LinkedHashMap<>();
        Map<String, List<GraphEdge>> undirectedAdj = new LinkedHashMap<>();
        for (String nodeId : nodeMap.keySet()) {
            adj.put(nodeId, new ArrayList<>());
            undirectedAdj.put(nodeId, new ArrayList<>());
        }

        Map<String, GraphEdge> edgeMap = new LinkedHashMap<>();
        boolean admissible = true;
        if (edgeList != null) {
            List<GraphEdge> sortedEdges = new ArrayList<>(edgeList);
            sortedEdges.sort(Comparator.comparing(GraphEdge::id));
            for (GraphEdge edge : sortedEdges) {
                if (edgeMap.putIfAbsent(edge.id(), edge) != null) {
                    throw new IllegalArgumentException("Duplicate edge id: " + edge.id());
                }
                GraphNode from = nodeMap.get(edge.fromNodeId());
                GraphNode to = nodeMap.get(edge.toNodeId());
                if (from == null) {
                    throw new IllegalArgumentException(
                            "Edge " + edge.id() + " references missing fromNodeId: " + edge.fromNodeId());
                }
                if (to == null) {
                    throw new IllegalArgumentException(
                            "Edge " + edge.id() + " references missing toNodeId: " + edge.toNodeId());
                }
                double straightLine = Math.hypot(from.x() - to.x(), from.y() - to.y());
                if (edge.effectiveCost() + 1e-9 < straightLine) {
                    admissible = false;
                }

                adj.get(edge.fromNodeId()).add(edge);
                undirectedAdj.get(edge.fromNodeId()).add(edge);
                if (!directed && !edge.fromNodeId().equals(edge.toNodeId())) {
                    GraphEdge reverse = new GraphEdge(
                            edge.id(),
                            edge.toNodeId(),
                            edge.fromNodeId(),
                            edge.distance(),
                            edge.travelTime(),
                            edge.capacity(),
                            edge.congestionMultiplier(),
                            edge.floodSeverity(),
                            edge.structuralDamage(),
                            edge.closed(),
                            edge.allowedVehicles());
                    adj.get(edge.toNodeId()).add(reverse);
                    undirectedAdj.get(edge.toNodeId()).add(reverse);
                } else if (directed && !edge.fromNodeId().equals(edge.toNodeId())) {
                    GraphEdge reverse = new GraphEdge(
                            edge.id(),
                            edge.toNodeId(),
                            edge.fromNodeId(),
                            edge.distance(),
                            edge.travelTime(),
                            edge.capacity(),
                            edge.congestionMultiplier(),
                            edge.floodSeverity(),
                            edge.structuralDamage(),
                            edge.closed(),
                            edge.allowedVehicles());
                    undirectedAdj.get(edge.toNodeId()).add(reverse);
                }
            }
        }

        Map<String, List<GraphEdge>> frozenAdj = new LinkedHashMap<>();
        adj.forEach((k, v) -> frozenAdj.put(k, Collections.unmodifiableList(v)));
        Map<String, List<GraphEdge>> frozenUndirected = new LinkedHashMap<>();
        undirectedAdj.forEach((k, v) -> frozenUndirected.put(k, Collections.unmodifiableList(v)));

        return new WeightedGraph(
                version == null || version.isBlank() ? "v1" : version,
                directed,
                Collections.unmodifiableMap(nodeMap),
                Collections.unmodifiableMap(edgeMap),
                Collections.unmodifiableMap(frozenAdj),
                Collections.unmodifiableMap(frozenUndirected),
                admissible);
    }

    public String getVersion() { return version; }
    public boolean isDirected() { return directed; }
    public Map<String, GraphNode> getNodes() { return nodes; }
    public Map<String, GraphEdge> getEdges() { return edges; }
    public List<GraphEdge> getOutgoingEdges(String nodeId) {
        return adjacency.getOrDefault(nodeId, List.of());
    }
    public List<GraphEdge> getUndirectedEdges(String nodeId) {
        return undirectedAdjacency.getOrDefault(nodeId, List.of());
    }
    public GraphNode getNode(String nodeId) { return nodes.get(nodeId); }
    public int nodeCount() { return nodes.size(); }
    public int edgeCount() { return edges.size(); }
    public boolean isEuclideanAdmissible() { return euclideanAdmissible; }
}
