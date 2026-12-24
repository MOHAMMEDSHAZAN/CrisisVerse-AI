package com.crisisverse.optimization.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.optimization.allocation.KnapsackSupplyAllocator.SupplyAllocationResult;
import com.crisisverse.optimization.dependency.InfrastructureDependencyAnalyzer.DependencyAnalysisResult;
import com.crisisverse.optimization.dto.OptimizationDtos.AdvisorResponse;
import com.crisisverse.optimization.dto.OptimizationDtos.AlgorithmDescriptor;
import com.crisisverse.optimization.dto.OptimizationDtos.AssignCompareView;
import com.crisisverse.optimization.dto.OptimizationDtos.AssignRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.DependencyRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.FlowRequest;
import com.crisisverse.optimization.dto.OptimizationDtos.GraphAnalyzeRequest;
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
import com.crisisverse.optimization.flow.DinicMaxFlowSolver.MaxFlowResult;
import com.crisisverse.optimization.routing.GraphTraversalAnalyzer.GraphAnalysisResult;
import com.crisisverse.optimization.routing.RouteSearchResult;
import com.crisisverse.optimization.scheduling.EmergencyTaskScheduler.ScheduleResult;
import com.crisisverse.optimization.service.OptimizationOrchestrationService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/optimization")
public class OptimizationController {
    private final OptimizationOrchestrationService service;

    public OptimizationController(OptimizationOrchestrationService service) {
        this.service = service;
    }

    @PostMapping("/route")
    public OptimizationResponse<RouteSearchResult> route(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody RouteRequest request) {
        return service.route(principal.userId(), request);
    }

    @PostMapping("/route/compare")
    public OptimizationResponse<RouteCompareView> compareRoutes(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody RouteCompareRequest request) {
        return service.compareRoutes(principal.userId(), request);
    }

    @PostMapping("/graph/analyze")
    public OptimizationResponse<GraphAnalysisResult> analyzeGraph(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody GraphAnalyzeRequest request) {
        return service.analyzeGraph(principal.userId(), request);
    }

    @PostMapping("/assign")
    public OptimizationResponse<AssignCompareView> assign(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody AssignRequest request) {
        return service.assign(principal.userId(), request);
    }

    @PostMapping("/evacuation-flow")
    public OptimizationResponse<MaxFlowResult> evacuationFlow(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody FlowRequest request) {
        return service.evacuationFlow(principal.userId(), request);
    }

    @PostMapping("/supplies")
    public OptimizationResponse<SuppliesCompareView> allocateSupplies(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody SuppliesRequest request) {
        return service.allocateSupplies(principal.userId(), request);
    }

    @PostMapping("/schedule")
    public OptimizationResponse<ScheduleResult> scheduleTasks(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody ScheduleRequest request) {
        return service.scheduleTasks(principal.userId(), request);
    }

    @PostMapping("/dependencies")
    public OptimizationResponse<DependencyAnalysisResult> analyzeDependencies(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody DependencyRequest request) {
        return service.analyzeDependencies(principal.userId(), request);
    }

    @PostMapping("/nearest-facilities")
    public OptimizationResponse<NearestFacilityView> nearestFacilities(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody NearestFacilityRequest request) {
        return service.nearestFacilities(principal.userId(), request);
    }

    @PostMapping("/recommendations")
    public OptimizationResponse<AdvisorResponse> recommend(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody RecommendationRequest request) {
        return service.recommend(principal.userId(), request);
    }

    @GetMapping("/algorithms")
    public List<AlgorithmDescriptor> listAlgorithms() {
        return service.listAlgorithms();
    }
}
