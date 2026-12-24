package com.crisisverse.optimization.flow;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Dinic's Maximum Flow solver with residual graph, BFS level graph,
 * blocking flow DFS, and minimum-cut bottleneck extraction.
 * Complexity: O(V^2 * E) general, O(E * sqrt(V)) on unit networks.
 */
public final class DinicMaxFlowSolver {

    public record FlowInputEdge(String id, String from, String to, long capacity) {}

    public record EdgeFlowView(String id, String from, String to, long capacity, long flow, long remainingCapacity) {}

    public record MaxFlowResult(
            long maxFlow,
            long totalSourceDemand,
            long unallocatedDemand,
            List<EdgeFlowView> edgeFlows,
            List<EdgeFlowView> bottleneckCutEdges,
            List<String> sourceSideMinCutNodes,
            long executionTimeNanos) {}

    private static final class ResidualEdge {
        final String id;
        final String fromLabel;
        final String toLabel;
        final int to;
        final int rev;
        final long capacity;
        long flow;
        final boolean forward;

        ResidualEdge(String id, String fromLabel, String toLabel, int to, int rev, long capacity, boolean forward) {
            this.id = id;
            this.fromLabel = fromLabel;
            this.toLabel = toLabel;
            this.to = to;
            this.rev = rev;
            this.capacity = capacity;
            this.forward = forward;
        }
    }

    public MaxFlowResult solve(
            List<String> nodeIds,
            List<FlowInputEdge> inputEdges,
            String sourceNode,
            String sinkNode,
            long totalDemand) {
        long startNs = System.nanoTime();
        if (nodeIds == null || nodeIds.isEmpty() || sourceNode == null || sinkNode == null) {
            throw new IllegalArgumentException("Nodes, source, and sink must not be empty.");
        }
        if (sourceNode.equals(sinkNode)) {
            throw new IllegalArgumentException("Source and sink nodes must be distinct.");
        }

        Map<String, Integer> idxMap = new LinkedHashMap<>();
        for (String id : nodeIds) {
            if (id == null || id.isBlank()) {
                throw new IllegalArgumentException("Node id must not be blank.");
            }
            if (idxMap.putIfAbsent(id, idxMap.size()) != null) {
                throw new IllegalArgumentException("Duplicate node id in flow network: " + id);
            }
        }
        Integer sIdx = idxMap.get(sourceNode);
        Integer tIdx = idxMap.get(sinkNode);
        if (sIdx == null || tIdx == null) {
            throw new IllegalArgumentException("Source or sink node not present in nodeIds.");
        }

        int n = idxMap.size();
        List<List<ResidualEdge>> adj = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }

        List<ResidualEdge> forwardEdges = new ArrayList<>();
        if (inputEdges != null) {
            for (FlowInputEdge e : inputEdges) {
                if (e.capacity() < 0) {
                    throw new IllegalArgumentException("Flow edge capacity must be >= 0 for edge: " + e.id());
                }
                Integer u = idxMap.get(e.from());
                Integer v = idxMap.get(e.to());
                if (u == null || v == null) {
                    throw new IllegalArgumentException("Flow edge references unknown node: " + e.id());
                }
                ResidualEdge fwd = new ResidualEdge(
                        e.id(), e.from(), e.to(), v, adj.get(v).size(), e.capacity(), true);
                ResidualEdge rev = new ResidualEdge(
                        e.id() + "_rev", e.to(), e.from(), u, adj.get(u).size(), 0L, false);
                adj.get(u).add(fwd);
                adj.get(v).add(rev);
                forwardEdges.add(fwd);
            }
        }

        int[] level = new int[n];
        int[] ptr = new int[n];
        long maxFlow = 0L;

        while (bfsLevelGraph(adj, sIdx, tIdx, level)) {
            Arrays.fill(ptr, 0);
            long pushed;
            while ((pushed = dfsBlockingFlow(adj, sIdx, tIdx, Long.MAX_VALUE, level, ptr)) > 0) {
                maxFlow = Math.addExact(maxFlow, pushed);
            }
        }

        // Min-cut extraction via BFS on residual graph from source
        boolean[] reachableFromSource = new boolean[n];
        ArrayDeque<Integer> q = new ArrayDeque<>();
        reachableFromSource[sIdx] = true;
        q.add(sIdx);
        while (!q.isEmpty()) {
            int u = q.poll();
            for (ResidualEdge e : adj.get(u)) {
                if (e.capacity - e.flow > 0 && !reachableFromSource[e.to]) {
                    reachableFromSource[e.to] = true;
                    q.add(e.to);
                }
            }
        }

        List<String> sourceSideNodes = new ArrayList<>();
        for (Map.Entry<String, Integer> entry : idxMap.entrySet()) {
            if (reachableFromSource[entry.getValue()]) {
                sourceSideNodes.add(entry.getKey());
            }
        }

        List<EdgeFlowView> edgeFlows = new ArrayList<>(forwardEdges.size());
        List<EdgeFlowView> cutEdges = new ArrayList<>();
        for (ResidualEdge e : forwardEdges) {
            long rem = e.capacity - e.flow;
            EdgeFlowView view = new EdgeFlowView(e.id, e.fromLabel, e.toLabel, e.capacity, e.flow, rem);
            edgeFlows.add(view);
            int u = idxMap.get(e.fromLabel);
            int v = idxMap.get(e.toLabel);
            if (e.capacity > 0 && reachableFromSource[u] && !reachableFromSource[v]) {
                cutEdges.add(view);
            }
        }

        long unallocated = Math.max(0L, totalDemand - maxFlow);
        return new MaxFlowResult(
                maxFlow,
                totalDemand,
                unallocated,
                List.copyOf(edgeFlows),
                List.copyOf(cutEdges),
                List.copyOf(sourceSideNodes),
                System.nanoTime() - startNs);
    }

    private boolean bfsLevelGraph(List<List<ResidualEdge>> adj, int s, int t, int[] level) {
        Arrays.fill(level, -1);
        ArrayDeque<Integer> q = new ArrayDeque<>();
        level[s] = 0;
        q.add(s);
        while (!q.isEmpty()) {
            int u = q.poll();
            for (ResidualEdge e : adj.get(u)) {
                if (level[e.to] < 0 && e.capacity - e.flow > 0) {
                    level[e.to] = level[u] + 1;
                    q.add(e.to);
                }
            }
        }
        return level[t] >= 0;
    }

    private long dfsBlockingFlow(
            List<List<ResidualEdge>> adj, int u, int t, long pushed, int[] level, int[] ptr) {
        if (pushed == 0 || u == t) {
            return pushed;
        }
        List<ResidualEdge> edges = adj.get(u);
        for (; ptr[u] < edges.size(); ptr[u]++) {
            ResidualEdge e = edges.get(ptr[u]);
            if (level[e.to] == level[u] + 1 && e.capacity - e.flow > 0) {
                long tr = dfsBlockingFlow(adj, e.to, t, Math.min(pushed, e.capacity - e.flow), level, ptr);
                if (tr > 0) {
                    e.flow += tr;
                    adj.get(e.to).get(e.rev).flow -= tr;
                    return tr;
                }
            }
        }
        return 0L;
    }
}
