package com.crisisverse.optimization.advisor;

import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyAnalysisResult;
import com.crisisverse.optimization.dto.OptimizationDtos.AdvisorRecommendation;
import com.crisisverse.optimization.dto.OptimizationDtos.AdvisorResponse;
import com.crisisverse.optimization.dto.OptimizationDtos.RecommendationRequest;
import com.crisisverse.optimization.graph.WeightedGraph;
import com.crisisverse.optimization.routing.AStarRouter;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer.GraphAnalysisResult;
import com.crisisverse.optimization.routing.RouteSearchResult;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;

/**
 * Deterministic, rule-based algorithmic optimization advisor.
 * Combines routing, reachability, and infrastructure dependency outputs into explainable recommendations.
 * Not a trained machine learning model.
 */
@Service
public class OptimizationAdvisorService {
    private final AStarRouter aStarRouter = new AStarRouter();
    private final GraphTraversalAnalyzer traversalAnalyzer = new GraphTraversalAnalyzer();
    private final InfrastructureDependencyAnalyzer dependencyAnalyzer = new InfrastructureDependencyAnalyzer();

    public AdvisorResponse generateRecommendations(WeightedGraph graph, RecommendationRequest req) {
        List<AdvisorRecommendation> recs = new ArrayList<>();

        GraphAnalysisResult reachability = traversalAnalyzer.analyze(
                graph, req.originNodeId(), req.vehicleType(), req.facilityNodeIds());

        if (!reachability.isolatedNodes().isEmpty()) {
            recs.add(new AdvisorRecommendation(
                    UUID.randomUUID().toString(),
                    "BFS_CONNECTED_COMPONENTS",
                    Map.of(
                            "isolatedNodeCount", reachability.isolatedNodes().size(),
                            "componentCount", reachability.connectedComponents().size()),
                    List.of("Road closures or vehicle restrictions partition the road network."),
                    reachability.reachableFacilities(),
                    "Static road graph snapshot; does not predict dynamic floodwater expansion.",
                    reachability.isolatedNodes().size()
                            + " road nodes are currently unreachable from " + req.originNodeId() + "."));
        }

        if (req.targetNodeId() != null && !req.targetNodeId().isBlank()) {
            RouteSearchResult route = aStarRouter.findShortestPath(
                    graph, req.originNodeId(), req.targetNodeId(), req.vehicleType());
            if (route.reachable()) {
                recs.add(new AdvisorRecommendation(
                        UUID.randomUUID().toString(),
                        "ASTAR_SHORTEST_PATH",
                        Map.of(
                                "totalCost", route.totalCost(),
                                "totalDistance", route.totalDistance(),
                                "exploredNodes", route.exploredNodes()),
                        List.of("Excludes closed edges and incompatible vehicle segments."),
                        reachability.reachableFacilities(),
                        "Assumes edge congestion and flood multipliers remain constant during traversal.",
                        "Recommended route to " + req.targetNodeId() + " via " + route.nodeIds().size()
                                + " nodes (cost=" + String.format("%.2f", route.totalCost()) + ")."));
            } else {
                recs.add(new AdvisorRecommendation(
                        UUID.randomUUID().toString(),
                        "ASTAR_SHORTEST_PATH",
                        Map.of("exploredNodes", route.exploredNodes()),
                        List.of("All candidate paths to " + req.targetNodeId() + " are blocked or restricted."),
                        reachability.reachableFacilities(),
                        "Requires road clearance or alternate vehicle dispatch.",
                        "Destination " + req.targetNodeId() + " is unreachable: " + route.reason()));
            }
        }

        if (req.infrastructureNodes() != null && !req.infrastructureNodes().isEmpty()) {
            DependencyAnalysisResult dep = dependencyAnalyzer.analyze(
                    req.infrastructureNodes(),
                    req.infrastructureEdges() == null ? List.of() : req.infrastructureEdges());
            if (!dep.allAffectedNodes().isEmpty()) {
                recs.add(new AdvisorRecommendation(
                        UUID.randomUUID().toString(),
                        "INFRASTRUCTURE_DEPENDENCY_BFS",
                        Map.of(
                                "affectedCount", dep.allAffectedNodes().size(),
                                "validDag", dep.validDag()),
                        List.of("Downstream facilities depend on upstream power/communications."),
                        List.of("Prioritize restoring root failed infrastructure nodes."),
                        "Educational dependency model; does not model real-world utility grids.",
                        dep.allAffectedNodes().size() + " infrastructure entities affected by upstream failures."));
            }
        }

        return new AdvisorResponse(
                "ALGORITHMIC_RULE_BASED_ADVISOR (not a trained ML model)",
                List.copyOf(recs));
    }
}
