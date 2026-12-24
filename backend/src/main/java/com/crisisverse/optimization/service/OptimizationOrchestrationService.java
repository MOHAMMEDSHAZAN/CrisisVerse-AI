package com.crisisverse.optimization.service;

import com.crisisverse.cache.CacheKeys;
import com.crisisverse.cache.CacheService;
import com.crisisverse.common.ApiException;
import com.crisisverse.redis.RedisProperties;
import com.fasterxml.jackson.core.type.TypeReference;
import com.crisisverse.optimization.advisor.OptimizationAdvisorService;
import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator;
import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator.SupplyAllocationResult;
import com.crisisverse.optimization.assignment.HungarianAssigner;
import com.crisisverse.optimization.assignment.HungarianAssigner.AssignmentResult;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyAnalysisResult;
import com.crisisverse.optimization.dto.OptimizationDtos.AdvisorResponse;
import com.crisisverse.optimization.dto.OptimizationDtos.AlgorithmDescriptor;
import com.crisisverse.optimization.dto.OptimizationDtos.AssignCompareView;
import com.crisisverse.optimization.dto.OptimizationDtos.AssignRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.DependencyRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.FlowRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.GraphAnalyzeRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.GraphEdgeDto;
import com.crisisverse.optimization.dto.OptimizationDtos.GraphNodeDto;
import com.crisisverse.optimization.dto.OptimizationDtos.GraphPayloadDto;
import com.crisisverse.optimization.dto.OptimizationDtos.NearestFacilityRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.NearestFacilityView;
import com.crisisverse.optimization.dto.OptimizationDtos.OptimizationResponse;
import com.crisisverse.optimization.dto.OptimizationDtos.RecommendationRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.RouteCompareRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.RouteCompareView;
import com.crisisverse.optimization.dto.OptimizationDtos.RouteRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.ScheduleRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.SuppliesCompareView;
import com.crisisverse.optimization.dto.OptimizationDtos.SuppliesRequest;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.MaxFlowResult;
import com.crisisverse.optimization.graph.GraphEdge;
import com.crisisverse.optimization.graph.GraphNode;
import com.crisisverse.optimization.graph.WeightedGraph;
import com.crisisverse.optimization.routing.AStarRouter;
import com.crisisverse.optimization.routing.DijkstraRouter;
import com.crisisverse.optimization.routing.DynamicRoutingService;
import com.crisisverse.optimization.routing.DynamicRoutingService.DynamicRouteRequest;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer.GraphAnalysisResult;
import com.crisisverse.optimization.routing.RouteSearchResult;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler.ScheduleResult;
import com.crisisverse.optimization.spatial.KdTree2D;
import com.crisisverse.optimization.spatial.KdTree2D.SpatialMatch;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class OptimizationOrchestrationService {
    private static final String ALGO_VERSION = "5E.1";

    private final OptimizationProperties props;
    private final OptimizationAdvisorService advisorService;
    private final DynamicRoutingService routingService = new DynamicRoutingService();
    private final DijkstraRouter dijkstraRouter = new DijkstraRouter();
    private final AStarRouter aStarRouter = new AStarRouter();
    private final GraphTraversalAnalyzer traversalAnalyzer = new GraphTraversalAnalyzer();
    private final HungarianAssigner hungarianAssigner = new HungarianAssigner();
    private final DinicMaxFlowSolver dinicSolver = new DinicMaxFlowSolver();
    private final KnapsackSupplyAllocator knapsackAllocator = new KnapsackSupplyAllocator();
    private final EmergencyTaskScheduler taskScheduler = new EmergencyTaskScheduler();
    private final InfrastructureDependencyAnalyzer dependencyAnalyzer = new InfrastructureDependencyAnalyzer();

    private final Semaphore concurrencyLimiter;
    private final ConcurrentHashMap<String, Deque<Long>> rateWindows = new ConcurrentHashMap<>();
    private final CacheService cacheService;
    private final RedisProperties redisProperties;

    public OptimizationOrchestrationService(
            OptimizationProperties props,
            OptimizationAdvisorService advisorService,
            CacheService cacheService,
            RedisProperties redisProperties) {
        this.props = props;
        this.advisorService = advisorService;
        this.cacheService = cacheService;
        this.redisProperties = redisProperties;
        this.concurrencyLimiter = new Semaphore(props.getMaxConcurrentRequests());
    }

    public OptimizationResponse<RouteSearchResult> route(String userId, RouteRequest req) {
        return executeGuarded(userId, () -> {
            WeightedGraph graph = buildGraph(req.graph());
            String algo = req.algorithm() == null ? "ASTAR" : req.algorithm().trim().toUpperCase();
            RouteSearchResult res = routingService.computeRoute(new DynamicRouteRequest(
                    graph,
                    req.expectedGraphVersion(),
                    req.sourceNodeId(),
                    req.targetNodeId(),
                    req.vehicleType(),
                    algo));
            return new OptimizationResponse<>(
                    res.algorithm(),
                    ALGO_VERSION,
                    res.reachable() ? "REACHABLE" : "UNREACHABLE",
                    graph.getVersion(),
                    res.executionTimeNanos(),
                    "O((V + E) log V)",
                    "O(V)",
                    res.reachable() ? List.of() : List.of(res.reason()),
                    res.reason(),
                    res);
        });
    }

    public OptimizationResponse<RouteCompareView> compareRoutes(String userId, RouteCompareRequest req) {
        return executeGuarded(userId, () -> {
            WeightedGraph graph = buildGraph(req.graph());
            RouteSearchResult d = dijkstraRouter.findShortestPath(
                    graph, req.sourceNodeId(), req.targetNodeId(), req.vehicleType());
            RouteSearchResult a = aStarRouter.findShortestPath(
                    graph, req.sourceNodeId(), req.targetNodeId(), req.vehicleType());
            boolean equalCost = d.reachable() == a.reachable()
                    && (!d.reachable() || Math.abs(d.totalCost() - a.totalCost()) <= 1e-6);
            double diff = (d.reachable() && a.reachable()) ? Math.abs(d.totalCost() - a.totalCost()) : 0.0;
            return new OptimizationResponse<>(
                    "DIJKSTRA_VS_ASTAR",
                    ALGO_VERSION,
                    equalCost ? "PARITY_VERIFIED" : "COST_DIVERGENCE",
                    graph.getVersion(),
                    d.executionTimeNanos() + a.executionTimeNanos(),
                    "O((V + E) log V)",
                    "O(V)",
                    List.of(),
                    "Compared Dijkstra and A* on identical graph snapshot.",
                    new RouteCompareView(d, a, equalCost, diff, d.exploredNodes() - a.exploredNodes()));
        });
    }

    public OptimizationResponse<GraphAnalysisResult> analyzeGraph(String userId, GraphAnalyzeRequest req) {
        return executeGuarded(userId, () -> {
            WeightedGraph graph = buildGraph(req.graph());
            GraphAnalysisResult res = traversalAnalyzer.analyze(
                    graph, req.originNodeId(), req.vehicleType(), req.facilityNodeIds());
            return new OptimizationResponse<>(
                    "BFS_DFS_COMPONENTS",
                    ALGO_VERSION,
                    "COMPLETED",
                    graph.getVersion(),
                    res.bfsTimeNanos() + res.dfsTimeNanos(),
                    "O(V + E)",
                    "O(V)",
                    List.of(),
                    "BFS reachability and iterative DFS component analysis.",
                    res);
        });
    }

    public OptimizationResponse<AssignCompareView> assign(String userId, AssignRequest req) {
        return executeGuarded(userId, () -> {
            if (req.vehicleIds().size() > props.getMaxAssignmentDimension()
                    || req.taskIds().size() > props.getMaxAssignmentDimension()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "ASSIGNMENT_LIMIT_EXCEEDED",
                        "Assignment matrix exceeds max dimension " + props.getMaxAssignmentDimension());
            }
            AssignmentResult hungarian = hungarianAssigner.solveHungarian(
                    req.vehicleIds(), req.taskIds(), req.costMatrix());
            AssignmentResult greedy = req.includeGreedyComparison()
                    ? hungarianAssigner.solveGreedy(req.vehicleIds(), req.taskIds(), req.costMatrix())
                    : null;
            double savings = greedy == null ? 0.0 : (greedy.totalCost() - hungarian.totalCost());
            return new OptimizationResponse<>(
                    "HUNGARIAN",
                    ALGO_VERSION,
                    hungarian.unassignedTasks().isEmpty() ? "OPTIMAL_COMPLETE" : "PARTIAL_ASSIGNMENT",
                    null,
                    hungarian.executionTimeNanos(),
                    "O(n^3) where n = max(V, T)",
                    "O(n^2)",
                    hungarian.explanations(),
                    "Optimal 1-to-1 minimum-cost assignment via Kuhn-Munkres.",
                    new AssignCompareView(hungarian, greedy, savings));
        });
    }

    public OptimizationResponse<MaxFlowResult> evacuationFlow(String userId, FlowRequest req) {
        return executeGuarded(userId, () -> {
            if (req.nodeIds().size() > props.getMaxFlowNodes()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "FLOW_LIMIT_EXCEEDED",
                        "Flow network nodes exceed limit " + props.getMaxFlowNodes());
            }
            MaxFlowResult res = dinicSolver.solve(
                    req.nodeIds(), req.edges(), req.sourceNode(), req.sinkNode(), req.totalDemand());
            return new OptimizationResponse<>(
                    "DINIC_MAX_FLOW",
                    ALGO_VERSION,
                    res.unallocatedDemand() == 0 ? "FULL_CAPACITY" : "BOTTLENECK_LIMITED",
                    null,
                    res.executionTimeNanos(),
                    "O(V^2 * E)",
                    "O(V + E)",
                    List.of(),
                    "Static educational capacity flow; not a real-time evacuation-time prediction.",
                    res);
        });
    }

    public OptimizationResponse<SuppliesCompareView> allocateSupplies(String userId, SuppliesRequest req) {
        return executeGuarded(userId, () -> {
            if (req.packages().size() > props.getMaxKnapsackItems()
                    || req.capacity() > props.getMaxKnapsackCapacity()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "KNAPSACK_LIMIT_EXCEEDED",
                        "Knapsack input exceeds configured limits.");
            }
            SupplyAllocationResult dp = knapsackAllocator.solveOptimal(req.packages(), req.capacity());
            SupplyAllocationResult greedy = req.includeGreedyComparison()
                    ? knapsackAllocator.solveGreedy(req.packages(), req.capacity())
                    : null;
            int gain = greedy == null ? 0 : (dp.totalUtilityValue() - greedy.totalUtilityValue());
            return new OptimizationResponse<>(
                    "DP_0_1_KNAPSACK",
                    ALGO_VERSION,
                    "OPTIMAL",
                    null,
                    dp.executionTimeNanos(),
                    "O(n * W)",
                    "O(n * W)",
                    List.of(),
                    "0/1 Knapsack dynamic programming allocation with greedy baseline.",
                    new SuppliesCompareView(dp, greedy, gain));
        });
    }

    public OptimizationResponse<ScheduleResult> scheduleTasks(String userId, ScheduleRequest req) {
        return executeGuarded(userId, () -> {
            if (req.tasks().size() > props.getMaxTasks()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "TASK_LIMIT_EXCEEDED",
                        "Task count exceeds limit " + props.getMaxTasks());
            }
            ScheduleResult res = taskScheduler.schedule(
                    req.tasks(), req.currentSimTimeSec(), req.availableVehicleTypes());
            return new OptimizationResponse<>(
                    "PRIORITY_QUEUE_AGING",
                    ALGO_VERSION,
                    "SCHEDULED",
                    null,
                    res.executionTimeNanos(),
                    "O(T log T)",
                    "O(T)",
                    List.of(),
                    res.disclaimer(),
                    res);
        });
    }

    public OptimizationResponse<DependencyAnalysisResult> analyzeDependencies(
            String userId, DependencyRequest req) {
        return executeGuarded(userId, () -> {
            if (req.nodes().size() > props.getMaxGraphNodes()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST, "DEPENDENCY_LIMIT_EXCEEDED", "Dependency node limit exceeded.");
            }
            DependencyAnalysisResult res = dependencyAnalyzer.analyze(req.nodes(), req.edges());
            return new OptimizationResponse<>(
                    "KAHN_TOPOLOGICAL_SORT",
                    ALGO_VERSION,
                    res.validDag() ? "VALID_DAG" : "CYCLE_DETECTED",
                    null,
                    res.executionTimeNanos(),
                    "O(V + E)",
                    "O(V + E)",
                    res.validDag() ? List.of() : List.of("Cyclic dependency detected: " + res.cycleNodes()),
                    res.validDag()
                            ? "Valid dependency DAG; topological order and impact chains computed."
                            : "Directed cycle detected; topological sort aborted safely.",
                    res);
        });
    }

    public OptimizationResponse<NearestFacilityView> nearestFacilities(
            String userId, NearestFacilityRequest req) {
        return executeGuarded(userId, () -> {
            if (req.facilities().size() > props.getMaxSpatialPoints()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST, "SPATIAL_LIMIT_EXCEEDED", "Facility count exceeds limit.");
            }
            long t0 = System.nanoTime();
            KdTree2D tree = new KdTree2D(req.facilities());
            List<SpatialMatch> kNearest = tree.kNearest(
                    req.queryX(), req.queryY(), req.k(), req.requiredType(), req.operationalOnly());
            List<SpatialMatch> withinRadius = req.radius() == null
                    ? List.of()
                    : tree.radiusSearch(
                            req.queryX(), req.queryY(), req.radius(), req.requiredType(), req.operationalOnly());
            List<SpatialMatch> brute = req.compareBruteForce()
                    ? tree.bruteForceKNearest(
                            req.queryX(), req.queryY(), req.k(), req.requiredType(), req.operationalOnly())
                    : List.of();
            long elapsed = System.nanoTime() - t0;
            boolean matches = !req.compareBruteForce() || kNearest.equals(brute);
            return new OptimizationResponse<>(
                    "KD_TREE_2D",
                    ALGO_VERSION,
                    "COMPLETED",
                    null,
                    elapsed,
                    "O(log N) avg, O(N) worst",
                    "O(N)",
                    List.of(),
                    "Planar Euclidean spatial index; combine with road routing for actual travel time.",
                    new NearestFacilityView(
                            kNearest,
                            withinRadius,
                            brute,
                            matches,
                            "Planar simulation coordinates; geometric proximity does not guarantee road reachability."));
        });
    }

    public OptimizationResponse<AdvisorResponse> recommend(String userId, RecommendationRequest req) {
        return executeGuarded(userId, () -> {
            long t0 = System.nanoTime();
            WeightedGraph graph = buildGraph(req.graph());
            AdvisorResponse res = advisorService.generateRecommendations(graph, req);
            return new OptimizationResponse<>(
                    "ALGORITHMIC_ADVISOR",
                    ALGO_VERSION,
                    "COMPLETED",
                    graph.getVersion(),
                    System.nanoTime() - t0,
                    "O((V + E) log V)",
                    "O(V + E)",
                    List.of(),
                    res.advisorType(),
                    res);
        });
    }

    public List<AlgorithmDescriptor> listAlgorithms() {
        String key = CacheKeys.algorithmDescriptors(redisProperties.getKeyPrefix(), ALGO_VERSION);
        return cacheService.getOrLoad(
                "algorithms",
                key,
                redisProperties.getTtlAlgorithmsSec(),
                new TypeReference<List<AlgorithmDescriptor>>() {},
                () -> List.of(
                new AlgorithmDescriptor("BINARY_MIN_HEAP", "Binary Min-Heap", "DATA_STRUCTURE", "O(log n) push/pop, O(1) peek", "O(n)", "Array-backed binary heap with lazy duplicate support."),
                new AlgorithmDescriptor("DIJKSTRA", "Dijkstra Shortest Path", "ROUTING", "O((V + E) log V)", "O(V)", "Weighted shortest path with closures, congestion, and hazard penalties."),
                new AlgorithmDescriptor("ASTAR", "A* Search", "ROUTING", "O((V + E) log V)", "O(V)", "Admissible Euclidean heuristic with automatic zero-heuristic fallback."),
                new AlgorithmDescriptor("BFS_DFS", "BFS & Iterative DFS", "GRAPH_ANALYSIS", "O(V + E)", "O(V)", "Reachability, connected components, and isolated community detection."),
                new AlgorithmDescriptor("HUNGARIAN", "Hungarian (Kuhn-Munkres)", "ASSIGNMENT", "O(n^3)", "O(n^2)", "Optimal 1-to-1 minimum-cost vehicle-to-task matching."),
                new AlgorithmDescriptor("DINIC_MAX_FLOW", "Dinic Maximum Flow", "FLOW_NETWORK", "O(V^2 * E)", "O(V + E)", "Educational evacuation capacity flow and minimum-cut bottleneck detection."),
                new AlgorithmDescriptor("DP_KNAPSACK", "0/1 Knapsack DP", "RESOURCE_ALLOCATION", "O(n * W)", "O(n * W)", "Exact indivisible supply package optimization."),
                new AlgorithmDescriptor("TASK_SCHEDULER", "Priority Queue + Aging", "SCHEDULING", "O(T log T)", "O(T)", "Rule-based educational task prioritization with starvation prevention."),
                new AlgorithmDescriptor("KAHN_DAG", "Topological Sort & Cycle Detection", "DEPENDENCY_GRAPH", "O(V + E)", "O(V + E)", "Infrastructure dependency ordering and failure propagation."),
                new AlgorithmDescriptor("KD_TREE_2D", "2D K-D Tree", "SPATIAL_INDEX", "O(log N) avg, O(N) worst", "O(N)", "Planar k-nearest and radius facility search.")));
    }

    private WeightedGraph buildGraph(GraphPayloadDto dto) {
        List<GraphNode> nodes = dto.nodes().stream()
                .map(n -> new GraphNode(n.id(), n.x(), n.y(), n.flooded()))
                .toList();
        List<GraphEdge> edges = dto.edges().stream()
                .map(e -> new GraphEdge(
                        e.id(),
                        e.fromNodeId(),
                        e.toNodeId(),
                        e.distance(),
                        e.travelTime(),
                        e.capacity(),
                        e.congestionMultiplier() <= 0 ? 1.0 : e.congestionMultiplier(),
                        e.floodSeverity(),
                        e.structuralDamage(),
                        e.closed(),
                        e.allowedVehicles()))
                .toList();
        return WeightedGraph.create(
                dto.version(),
                dto.directed(),
                nodes,
                edges,
                props.getMaxGraphNodes(),
                props.getMaxGraphEdges());
    }

    private <T> T executeGuarded(String userId, Supplier<T> action) {
        checkRateLimit(userId);
        if (!concurrencyLimiter.tryAcquire()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "OPTIMIZATION_BUSY",
                    "Optimization engine concurrency limit reached. Please retry shortly.");
        }
        try {
            return action.get();
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OPTIMIZATION_INPUT", ex.getMessage());
        } catch (IllegalStateException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "OPTIMIZATION_STATE_CONFLICT", ex.getMessage());
        } finally {
            concurrencyLimiter.release();
        }
    }

    private void checkRateLimit(String userId) {
        long now = System.currentTimeMillis();
        long cutoff = now - 60_000L;
        Deque<Long> window = rateWindows.computeIfAbsent(userId, k -> new ArrayDeque<>());
        synchronized (window) {
            while (!window.isEmpty() && window.peekFirst() < cutoff) {
                window.pollFirst();
            }
            if (window.size() >= props.getRateLimitPerMinute()) {
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "OPTIMIZATION_RATE_LIMITED",
                        "Optimization request rate limit exceeded (" + props.getRateLimitPerMinute() + "/min).");
            }
            window.addLast(now);
        }
    }
}
