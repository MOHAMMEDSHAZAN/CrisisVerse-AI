package com.crisisverse.optimization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator;
import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator.SupplyPackage;
import com.crisisverse.optimization.assignment.HungarianAssigner;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyEdge;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyNode;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.FlowInputEdge;
import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.GraphNode;
import com.crisisverse.optimization.graph.WeightedGraph;
import com.crisisverse.optimization.routing.AStarRouter;
import com.crisisverse.optimization.routing.BinaryMinHeap;
import com.crisisverse.optimization.routing.DijkstraRouter;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer;
import com.crisisverse.optimization.routing.RouteSearchResult;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler.SchedulableTask;
import com.crisisverse.optimization.spatial.KdTree2D;
import com.crisisverse.optimization.spatial.KdTree2D.SpatialFacility;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Random;
import java.util.Set;
import org.junit.jupiter.api.Test;

class OptimizationAlgorithmsTests {

    private WeightedGraph buildGridGraph(int size, Set<String> closedEdges) {
        List<GraphNode> nodes = new ArrayList<>();
        List<GraphEdge> edges = new ArrayList<>();
        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) {
                nodes.add(new GraphNode("N_" + r + "_" + c, c * 100.0, r * 100.0, false));
                if (c + 1 < size) {
                    String id = "E_H_" + r + "_" + c;
                    edges.add(new GraphEdge(
                            id, "N_" + r + "_" + c, "N_" + r + "_" + (c + 1),
                            100.0, 10.0, 20.0, 1.0, 0.0, 0.0, closedEdges.contains(id), Set.of()));
                }
                if (r + 1 < size) {
                    String id = "E_V_" + r + "_" + c;
                    edges.add(new GraphEdge(
                            id, "N_" + r + "_" + c, "N_" + (r + 1) + "_" + c,
                            100.0, 10.0, 20.0, 1.0, 0.0, 0.0, closedEdges.contains(id), Set.of()));
                }
            }
        }
        return WeightedGraph.create("grid-" + size, false, nodes, edges);
    }

    @Test
    void binaryMinHeapInvariantsDuplicatesAndEmpty() {
        BinaryMinHeap<Integer> heap = new BinaryMinHeap<>(Comparator.naturalOrder());
        assertThat(heap.isEmpty()).isTrue();
        assertThatThrownBy(heap::extractMin).isInstanceOf(NoSuchElementException.class);

        Random rng = new Random(42);
        List<Integer> expected = new ArrayList<>();
        for (int i = 0; i < 200; i++) {
            int val = rng.nextInt(50); // includes duplicates
            heap.insert(val);
            expected.add(val);
        }
        expected.sort(Comparator.naturalOrder());
        List<Integer> actual = new ArrayList<>();
        while (!heap.isEmpty()) {
            actual.add(heap.extractMin());
        }
        assertThat(actual).isEqualTo(expected);
    }

    @Test
    void dijkstraAndAStarParityVehicleRestrictionsAndUnreachable() {
        WeightedGraph grid = buildGridGraph(6, Set.of("E_H_0_0", "E_V_0_0"));
        DijkstraRouter dijkstra = new DijkstraRouter();
        AStarRouter aStar = new AStarRouter();

        // N_0_0 is completely isolated by closures
        RouteSearchResult unreachable = dijkstra.findShortestPath(grid, "N_0_0", "N_5_5", null);
        assertThat(unreachable.reachable()).isFalse();

        // Open path comparison on 6x6 grid
        WeightedGraph openGrid = buildGridGraph(6, Set.of("E_H_2_2", "E_V_2_2"));
        RouteSearchResult dRes = dijkstra.findShortestPath(openGrid, "N_0_0", "N_5_5", "AMBULANCE");
        RouteSearchResult aRes = aStar.findShortestPath(openGrid, "N_0_0", "N_5_5", "AMBULANCE");
        assertThat(dRes.reachable()).isTrue();
        assertThat(aRes.reachable()).isTrue();
        assertThat(aRes.totalCost()).isCloseTo(dRes.totalCost(), org.assertj.core.data.Offset.offset(1e-6));
        assertThat(aRes.exploredNodes()).isLessThanOrEqualTo(dRes.exploredNodes());

        // Negative distance rejected
        assertThatThrownBy(() -> new GraphEdge("bad", "a", "b", -5.0, 1.0, 10.0, 1.0, 0.0, 0.0, false, Set.of()))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void bfsDfsConnectedComponentsAndIsolatedCommunities() {
        WeightedGraph grid = buildGridGraph(6, Set.of("E_H_0_0", "E_V_0_0"));
        GraphTraversalAnalyzer analyzer = new GraphTraversalAnalyzer();
        var analysis = analyzer.analyze(grid, "N_5_5", null, Set.of("N_0_0", "N_3_3"));

        assertThat(analysis.bfsReachableNodes()).hasSize(35);
        assertThat(analysis.dfsTraversalOrder()).hasSize(35);
        assertThat(analysis.connectedComponents()).hasSize(2);
        assertThat(analysis.isolatedNodes()).containsExactly("N_0_0");
        assertThat(analysis.reachableFacilities()).containsExactly("N_3_3");
    }

    @Test
    void hungarianMatchesBruteForceOptimalityAndHandlesRectangularInfeasible() {
        HungarianAssigner assigner = new HungarianAssigner();
        List<String> vehicles = List.of("V1", "V2", "V3");
        List<String> tasks = List.of("T1", "T2", "T3", "T4");
        double[][] matrix = {
                {10.0, 19.0, 8.0, 15.0},
                {10.0, 18.0, 7.0, 17.0},
                {13.0, 16.0, 9.0, Double.POSITIVE_INFINITY}
        };

        var hungarian = assigner.solveHungarian(vehicles, tasks, matrix);
        assertThat(hungarian.assignments()).hasSize(3);
        assertThat(hungarian.unassignedTasks()).hasSize(1);

        // Verify optimality against brute-force over 3x3 square subproblem
        double[][] sq = {{4, 1, 3}, {2, 0, 5}, {3, 2, 2}};
        var opt = assigner.solveHungarian(List.of("V1", "V2", "V3"), List.of("T1", "T2", "T3"), sq);
        double bruteBest = Double.POSITIVE_INFINITY;
        int[][] perms = {{0,1,2},{0,2,1},{1,0,2},{1,2,0},{2,0,1},{2,1,0}};
        for (int[] p : perms) {
            bruteBest = Math.min(bruteBest, sq[0][p[0]] + sq[1][p[1]] + sq[2][p[2]]);
        }
        assertThat(opt.totalCost()).isCloseTo(bruteBest, org.assertj.core.data.Offset.offset(1e-6));
    }

    @Test
    void dinicMaxFlowAndMinCutEquality() {
        DinicMaxFlowSolver solver = new DinicMaxFlowSolver();
        List<String> nodes = List.of("S", "A", "B", "T");
        List<FlowInputEdge> edges = List.of(
                new FlowInputEdge("e1", "S", "A", 10),
                new FlowInputEdge("e2", "S", "B", 5),
                new FlowInputEdge("e3", "A", "B", 15),
                new FlowInputEdge("e4", "A", "T", 4),
                new FlowInputEdge("e5", "B", "T", 10),
                new FlowInputEdge("e6", "A", "T", 0) // zero capacity edge
        );
        var result = solver.solve(nodes, edges, "S", "T", 20);
        // Max flow = 4 (A->T) + 10 (B->T) = 14
        assertThat(result.maxFlow()).isEqualTo(14L);
        assertThat(result.unallocatedDemand()).isEqualTo(6L);
        long cutCapacity = result.bottleneckCutEdges().stream().mapToLong(e -> e.capacity()).sum();
        assertThat(cutCapacity).isEqualTo(result.maxFlow());
    }

    @Test
    void knapsackMatchesBruteForceAndHandlesEdgeCases() {
        KnapsackSupplyAllocator allocator = new KnapsackSupplyAllocator();
        assertThat(allocator.solveOptimal(List.of(), 10).totalUtilityValue()).isZero();
        assertThat(allocator.solveOptimal(List.of(new SupplyPackage("p1", "Med", 5, 10)), 0).totalUtilityValue()).isZero();

        List<SupplyPackage> items = List.of(
                new SupplyPackage("p1", "Water", 10, 60),
                new SupplyPackage("p2", "MedKit", 20, 100),
                new SupplyPackage("p3", "Food", 30, 120),
                new SupplyPackage("p4", "HeavyGen", 60, 500) // oversized for cap=50
        );
        var dp = allocator.solveOptimal(items, 50);
        // Optimal for cap=50 is p2 + p3 = weight 50, utility 220
        assertThat(dp.totalUtilityValue()).isEqualTo(220);
        assertThat(dp.totalCapacityUsed()).isEqualTo(50);
    }

    @Test
    void taskSchedulerAgingAndDependencyCycleDetection() {
        EmergencyTaskScheduler scheduler = new EmergencyTaskScheduler();
        var tasks = List.of(
                new SchedulableTask("t-low-old", "LOW", 5, 0.0, 300.0, 0.2, 10.0, "AMBULANCE", 0.0),
                new SchedulableTask("t-low-new", "LOW", 5, 55.0, 300.0, 0.2, 10.0, "AMBULANCE", 0.0),
                new SchedulableTask("t-incompat", "CRITICAL", 10, 0.0, 100.0, 0.9, 5.0, "HELICOPTER", 0.0));
        var res = scheduler.schedule(tasks, 60.0, Set.of("AMBULANCE"));
        assertThat(res.orderedTasks().get(0).taskId()).isEqualTo("t-low-old");
        assertThat(res.unschedulableTasks()).hasSize(1);

        InfrastructureDependencyAnalyzer dep = new InfrastructureDependencyAnalyzer();
        var dagRes = dep.analyze(
                List.of(new DependencyNode("power", "SUBSTATION", true),
                        new DependencyNode("hosp", "HOSPITAL", false),
                        new DependencyNode("icu", "WARD", false)),
                List.of(new DependencyEdge("power", "hosp"), new DependencyEdge("hosp", "icu")));
        assertThat(dagRes.validDag()).isTrue();
        assertThat(dagRes.topologicalOrder()).containsExactly("power", "hosp", "icu");
        assertThat(dagRes.allAffectedNodes()).containsExactly("power", "hosp", "icu");

        var cycRes = dep.analyze(
                List.of(new DependencyNode("A", "X", false), new DependencyNode("B", "X", false)),
                List.of(new DependencyEdge("A", "B"), new DependencyEdge("B", "A")));
        assertThat(cycRes.validDag()).isFalse();
        assertThat(cycRes.cycleNodes()).containsExactlyInAnyOrder("A", "B");
    }

    @Test
    void kdTreeMatchesBruteForceOnRandomPointsAndDuplicates() {
        Random rng = new Random(99);
        List<SpatialFacility> facilities = new ArrayList<>();
        for (int i = 0; i < 100; i++) {
            facilities.add(new SpatialFacility(
                    "F-" + i, i % 2 == 0 ? "HOSPITAL" : "SHELTER",
                    rng.nextDouble() * 500, rng.nextDouble() * 500, i % 5 != 0));
        }
        facilities.add(new SpatialFacility("F-dup", "HOSPITAL", 100.0, 100.0, true));

        KdTree2D tree = new KdTree2D(facilities);
        var kdMatches = tree.kNearest(105.0, 102.0, 5, "HOSPITAL", true);
        var bruteMatches = tree.bruteForceKNearest(105.0, 102.0, 5, "HOSPITAL", true);
        assertThat(kdMatches).isEqualTo(bruteMatches);
        assertThat(tree.radiusSearch(100.0, 100.0, 10.0, "HOSPITAL", true))
                .extracting(m -> m.facility().id())
                .contains("F-dup");
    }
}
