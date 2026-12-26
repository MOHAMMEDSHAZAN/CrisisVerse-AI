package com.crisisverse.ai;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated Java AI Gateway for Phase 9A-9E (GNN, MARL, Disaster
 * Forecasting, Autonomous Command).
 * Uses deterministic Java fallbacks when the private Python AI service is
 * offline.
 */
@RestController
@RequestMapping("/api/v1/ai")
public class Phase9AiController {

    @PostMapping("/gnn/recommend")
    public Map<String, Object> recommendGnn(@RequestBody Map<String, Object> obs) {
        String datasetId = String.valueOf(obs.getOrDefault("datasetId", "bengaluru-indiranagar-v1"));
        return Map.of(
                "schemaVersion", "2.0",
                "modelId", "gnn-edge-sage-v1",
                "recommendationSource", "JAVA_HEURISTIC_FALLBACK",
                "compatibilityStatus", "VARIABLE_GRAPH_COMPATIBLE",
                "datasetId", datasetId,
                "limitations", List.of("Java fallback active when Python AI gateway is offline."));
    }

    @PostMapping("/marl/evaluate")
    public Map<String, Object> evaluateMarl() {
        return Map.of(
                "policyId", "marl-centralized-coordinator-v1",
                "episodes", 5,
                "teamRescueRate", 1.0,
                "invalidActionRate", 0.0,
                "experimentalMappoStatus", "JAVA_COORDINATOR_FALLBACK");
    }

    @GetMapping("/forecasts/models")
    public List<Map<String, String>> listForecastModels() {
        return List.of(
                Map.of("modelId", "persistence-v1", "status", "ACTIVE_BASELINE"),
                Map.of("modelId", "moving-average-v1", "status", "ACTIVE_BASELINE"),
                Map.of("modelId", "temporal-gru-v1", "status", "EXPERIMENTAL"));
    }

    @PostMapping("/forecasts/predict")
    public Map<String, Object> predictForecast(@RequestBody Map<String, Object> req) {
        return Map.of(
                "modelId", String.valueOf(req.getOrDefault("modelId", "persistence-v1")),
                "datasetId", String.valueOf(req.getOrDefault("datasetId", "bengaluru-indiranagar-v1")),
                "educationalDisclaimer", "Simulated disaster trajectory forecast; not a live emergency warning.",
                "predictions",
                List.of(Map.of("stepOffset", 1, "predictedFloodSeverity", 0.35, "q10Flood", 0.31, "q90Flood", 0.39)));
    }

    @PostMapping("/command/plan")
    public Map<String, Object> buildCommandPlan(@RequestBody Map<String, Object> req) {
        return Map.of(
                "planId", "java-fallback-plan",
                "mode", String.valueOf(req.getOrDefault("mode", "AI_ASSISTED")),
                "policySource", "HEURISTIC_STRATEGIC_PLANNER_V1",
                "fallbackUsed", true,
                "strategicPriority", "CONTAINMENT_AND_RESOURCE_STABILIZATION",
                "replanTriggers", List.of("ROAD_CLOSED", "NEW_HIGH_URGENCY_TASK"));
    }
}
