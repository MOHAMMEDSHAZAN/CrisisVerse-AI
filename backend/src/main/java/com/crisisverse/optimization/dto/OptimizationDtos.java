package com.crisisverse.optimization.dto;

import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator.SupplyAllocationResult;
import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator.SupplyPackage;
import com.crisisverse.optimization.assignment.HungarianAssigner.AssignmentResult;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyAnalysisResult;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyEdge;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyNode;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.FlowInputEdge;
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.MaxFlowResult;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer.GraphAnalysisResult;
import com.crisisverse.optimization.routing.RouteSearchResult;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler.SchedulableTask;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler.ScheduleResult;
import com.crisisverse.optimization.spatial.KdTree2D.SpatialFacility;
import com.crisisverse.optimization.spatial.KdTree2D.SpatialMatch;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class OptimizationDtos {
    private OptimizationDtos() {}

    public record GraphNodeDto(@NotBlank String id, double x, double y, boolean flooded) {}

    public record GraphEdgeDto(
            @NotBlank String id,
            @NotBlank String fromNodeId,
            @NotBlank String toNodeId,
            double distance,
            double travelTime,
            double capacity,
            double congestionMultiplier,
            double floodSeverity,
            double structuralDamage,
            boolean closed,
            Set<String> allowedVehicles) {}

    public record GraphPayloadDto(
            String version,
            boolean directed,
            @NotEmpty List<@Valid GraphNodeDto> nodes,
            @NotNull List<@Valid GraphEdgeDto> edges) {}

    public record RouteRequest(
            @NotNull @Valid GraphPayloadDto graph,
            String expectedGraphVersion,
            @NotBlank String sourceNodeId,
            @NotBlank String targetNodeId,
            String vehicleType,
            String algorithm) {}

    public record RouteCompareRequest(
            @NotNull @Valid GraphPayloadDto graph,
            @NotBlank String sourceNodeId,
            @NotBlank String targetNodeId,
            String vehicleType) {}

    public record GraphAnalyzeRequest(
            @NotNull @Valid GraphPayloadDto graph,
            @NotBlank String originNodeId,
            String vehicleType,
            Set<String> facilityNodeIds) {}

    public record AssignRequest(
            @NotNull List<String> vehicleIds,
            @NotNull List<String> taskIds,
            @NotNull double[][] costMatrix,
            boolean includeGreedyComparison) {}

    public record FlowRequest(
            @NotEmpty List<String> nodeIds,
            @NotNull List<FlowInputEdge> edges,
            @NotBlank String sourceNode,
            @NotBlank String sinkNode,
            @Min(0) long totalDemand) {}

    public record SuppliesRequest(
            @NotNull List<SupplyPackage> packages,
            @Min(0) @Max(50000) int capacity,
            boolean includeGreedyComparison) {}

    public record ScheduleRequest(
            @NotNull List<SchedulableTask> tasks,
            @Min(0) double currentSimTimeSec,
            Set<String> availableVehicleTypes) {}

    public record DependencyRequest(
            @NotEmpty List<DependencyNode> nodes,
            @NotNull List<DependencyEdge> edges) {}

    public record NearestFacilityRequest(
            @NotNull List<SpatialFacility> facilities,
            double queryX,
            double queryY,
            @Min(1) @Max(100) int k,
            Double radius,
            String requiredType,
            boolean operationalOnly,
            boolean compareBruteForce) {}

    public record RecommendationRequest(
            @NotNull @Valid GraphPayloadDto graph,
            @NotBlank String originNodeId,
            String targetNodeId,
            String vehicleType,
            Set<String> facilityNodeIds,
            List<DependencyNode> infrastructureNodes,
            List<DependencyEdge> infrastructureEdges) {}

    public record OptimizationResponse<T>(
            String algorithmId,
            String algorithmVersion,
            String status,
            String graphVersion,
            long executionDurationNanos,
            String timeComplexity,
            String spaceComplexity,
            List<String> constraintViolations,
            String explanation,
            T result) {}

    public record RouteCompareView(
            RouteSearchResult dijkstra,
            RouteSearchResult aStar,
            boolean equalOptimalCost,
            double costDifference,
            int nodesSavedByAStar) {}

    public record AssignCompareView(
            AssignmentResult hungarian,
            AssignmentResult greedy,
            double costSavings) {}

    public record SuppliesCompareView(
            SupplyAllocationResult dynamicProgramming,
            SupplyAllocationResult greedy,
            int utilityGain) {}

    public record NearestFacilityView(
            List<SpatialMatch> kNearest,
            List<SpatialMatch> withinRadius,
            List<SpatialMatch> bruteForceKNearest,
            boolean matchesBruteForce,
            String coordinateNote) {}

    public record AdvisorRecommendation(
            String recommendationId,
            String algorithmUsed,
            Map<String, Object> calculatedMetrics,
            List<String> constraints,
            List<String> alternatives,
            String limitations,
            String explanation) {}

    public record AdvisorResponse(
            String advisorType,
            List<AdvisorRecommendation> recommendations) {}

    public record AlgorithmDescriptor(
            String id,
            String name,
            String category,
            String timeComplexity,
            String spaceComplexity,
            String educationalNote) {}

    public record OptimizationEnvelope(
            RouteSearchResult route,
            GraphAnalysisResult analysis,
            MaxFlowResult flow,
            ScheduleResult schedule,
            DependencyAnalysisResult dependency) {}
}
