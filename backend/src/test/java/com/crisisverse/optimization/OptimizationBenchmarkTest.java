package com.crisisverse.optimization;

import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator;
import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator.SupplyPackage;
import com.crisisverse.optimization.assignment.HungarianAssigner;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.FlowInputEdge;
import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.GraphNode;
import com.crisisverse.optimization.graph.WeightedGraph;
import com.crisisverse.optimization.routing.AStarRouter;
import com.crisisverse.optimization.routing.DijkstraRouter;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer;
import com.crisisverse.optimization.spatial.KdTree2D;
import com.crisisverse.optimization.spatial.KdTree2D.SpatialFacility;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * Reproducible JVM benchmark runner with warmup, fixed seed (42), System.nanoTime(),
 * median/P95/min/max latency, and CSV/JSON export.
 */
class OptimizationBenchmarkTest {
    private static final int WARMUP_ITERS = 5;
    private static final int MEASURE_ITERS = 20;

    private record BenchRow(
            String benchmark,
            String scale,
            int iterations,
            double minMs,
            double medianMs,
            double p95Ms,
            double maxMs,
            String metricSummary) {}

    @Test
    void runReproducibleBenchmarksAndExport() throws Exception {
        List<BenchRow> rows = new ArrayList<>();
        DijkstraRouter dijkstra = new DijkstraRouter();
        AStarRouter aStar = new AStarRouter();
        GraphTraversalAnalyzer traversal = new GraphTraversalAnalyzer();

        for (int gridSize : new int[] {6, 20, 50, 100}) {
            WeightedGraph g = buildGrid(gridSize);
            String src = "N_0_0";
            String dst = "N_" + (gridSize - 1) + "_" + (gridSize - 1);
            String scale = gridSize + "x" + gridSize + " (" + g.nodeCount() + "V," + g.edgeCount() + "E)";

            rows.add(measure("Dijkstra (BinaryMinHeap)", scale, () -> dijkstra.findShortestPath(g, src, dst, null, false)));
            rows.add(measure("Dijkstra (JDK PriorityQueue)", scale, () -> dijkstra.findShortestPath(g, src, dst, null, true)));
            rows.add(measure("A* Search (Euclidean)", scale, () -> aStar.findShortestPath(g, src, dst, null)));
            rows.add(measure("BFS Reachability", scale, () -> traversal.bfsReachable(g, src, null)));
            rows.add(measure("Iterative DFS Traversal", scale, () -> traversal.dfsReachable(g, src, null)));
        }

        HungarianAssigner assigner = new HungarianAssigner();
        Random rng = new Random(42);
        for (int dim : new int[] {5, 10, 25, 50}) {
            List<String> v = new ArrayList<>();
            List<String> t = new ArrayList<>();
            double[][] mat = new double[dim][dim];
            for (int i = 0; i < dim; i++) {
                v.add("V" + i);
                t.add("T" + i);
                for (int j = 0; j < dim; j++) {
                    mat[i][j] = 1.0 + rng.nextInt(100);
                }
            }
            String scale = dim + "x" + dim;
            rows.add(measure("Hungarian O(n^3)", scale, () -> assigner.solveHungarian(v, t, mat)));
            rows.add(measure("Greedy Assignment", scale, () -> assigner.solveGreedy(v, t, mat)));
        }

        DinicMaxFlowSolver dinic = new DinicMaxFlowSolver();
        List<String> flowNodes = new ArrayList<>();
        List<FlowInputEdge> flowEdges = new ArrayList<>();
        for (int i = 0; i < 200; i++) flowNodes.add("F" + i);
        for (int i = 0; i < 199; i++) {
            flowEdges.add(new FlowInputEdge("e" + i, "F" + i, "F" + (i + 1), 10 + rng.nextInt(50)));
            if (i + 5 < 200) {
                flowEdges.add(new FlowInputEdge("s" + i, "F" + i, "F" + (i + 5), 5 + rng.nextInt(25)));
            }
        }
        rows.add(measure("Dinic Max Flow", "200V," + flowEdges.size() + "E",
                () -> dinic.solve(flowNodes, flowEdges, "F0", "F199", 500)));

        KnapsackSupplyAllocator knapsack = new KnapsackSupplyAllocator();
        List<SupplyPackage> pkgs = new ArrayList<>();
        for (int i = 0; i < 100; i++) {
            pkgs.add(new SupplyPackage("P" + i, "Pkg" + i, 1 + rng.nextInt(30), 5 + rng.nextInt(100)));
        }
        rows.add(measure("0/1 Knapsack DP", "100 items, cap=500", () -> knapsack.solveOptimal(pkgs, 500)));
        rows.add(measure("Greedy Supply Baseline", "100 items, cap=500", () -> knapsack.solveGreedy(pkgs, 500)));

        List<SpatialFacility> facs = new ArrayList<>();
        for (int i = 0; i < 2000; i++) {
            facs.add(new SpatialFacility("F" + i, "HOSPITAL", rng.nextDouble() * 1000, rng.nextDouble() * 1000, true));
        }
        KdTree2D kd = new KdTree2D(facs);
        rows.add(measure("K-D Tree 5-NN", "2000 facilities", () -> kd.kNearest(500, 500, 5, "HOSPITAL", true)));
        rows.add(measure("Brute-Force 5-NN", "2000 facilities", () -> kd.bruteForceKNearest(500, 500, 5, "HOSPITAL", true)));

        Path outDir = Path.of("target", "benchmarks");
        Files.createDirectories(outDir);
        StringBuilder csv = new StringBuilder("benchmark,scale,iterations,min_ms,median_ms,p95_ms,max_ms\n");
        for (BenchRow r : rows) {
            csv.append(String.format("%s,%s,%d,%.4f,%.4f,%.4f,%.4f%n",
                    r.benchmark(), r.scale().replace(",", ";"), r.iterations(), r.minMs(), r.medianMs(), r.p95Ms(), r.maxMs()));
        }
        Files.writeString(outDir.resolve("java-benchmarks.csv"), csv.toString());
        StringBuilder json = new StringBuilder("[\n");
        for (int i = 0; i < rows.size(); i++) {
            BenchRow r = rows.get(i);
            json.append(String.format(
                    "  {\"benchmark\":\"%s\",\"scale\":\"%s\",\"iterations\":%d,\"minMs\":%.4f,\"medianMs\":%.4f,\"p95Ms\":%.4f,\"maxMs\":%.4f}%s%n",
                    r.benchmark(), r.scale(), r.iterations(), r.minMs(), r.medianMs(), r.p95Ms(), r.maxMs(),
                    i + 1 < rows.size() ? "," : ""));
        }
        json.append("]\n");
        Files.writeString(outDir.resolve("java-benchmarks.json"), json.toString());
        System.out.println("BENCHMARK_CSV_WRITTEN=" + outDir.resolve("java-benchmarks.csv").toAbsolutePath());
    }

    private BenchRow measure(String name, String scale, Runnable fn) {
        for (int i = 0; i < WARMUP_ITERS; i++) {
            fn.run();
        }
        double[] samples = new double[MEASURE_ITERS];
        for (int i = 0; i < MEASURE_ITERS; i++) {
            long t0 = System.nanoTime();
            fn.run();
            samples[i] = (System.nanoTime() - t0) / 1_000_000.0;
        }
        Arrays.sort(samples);
        double min = samples[0];
        double median = samples[MEASURE_ITERS / 2];
        double p95 = samples[(int) Math.floor(MEASURE_ITERS * 0.95) - 1];
        double max = samples[MEASURE_ITERS - 1];
        return new BenchRow(name, scale, MEASURE_ITERS, min, median, p95, max, "");
    }

    private WeightedGraph buildGrid(int size) {
        List<GraphNode> nodes = new ArrayList<>(size * size);
        List<GraphEdge> edges = new ArrayList<>(size * size * 2);
        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) {
                nodes.add(new GraphNode("N_" + r + "_" + c, c * 100.0, r * 100.0, false));
                if (c + 1 < size) {
                    edges.add(new GraphEdge("H_" + r + "_" + c, "N_" + r + "_" + c, "N_" + r + "_" + (c + 1),
                            100.0, 10.0, 20.0, 1.0, 0.0, 0.0, false, Set.of()));
                }
                if (r + 1 < size) {
                    edges.add(new GraphEdge("V_" + r + "_" + c, "N_" + r + "_" + c, "N_" + (r + 1) + "_" + c,
                            100.0, 10.0, 20.0, 1.0, 0.0, 0.0, false, Set.of()));
                }
            }
        }
        return WeightedGraph.create("bench-" + size, false, nodes, edges);
    }
}
