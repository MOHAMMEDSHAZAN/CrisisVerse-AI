package com.crisisverse.ai;

import com.crisisverse.ai.AiBridgeDtos.AiRecommendationResponse;
import com.crisisverse.ai.AiBridgeDtos.ObservationStateV1;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DecisionExplanationService {
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final AiEngineProperties properties;
    private final AiEngineClientService aiEngineClientService;
    private final AiDecisionAuditRepository auditRepository;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public DecisionExplanationService(
            AiEngineProperties properties,
            AiEngineClientService aiEngineClientService,
            AiDecisionAuditRepository auditRepository,
            ObjectMapper objectMapper) {
        this.properties = properties;
        this.aiEngineClientService = aiEngineClientService;
        this.auditRepository = auditRepository;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofMillis(properties.getTimeoutMs()))
                .build();
    }

    @Transactional
    public Map<String, Object> explainDecision(
            UUID playerId, ObservationStateV1 obs, String correlationId) {
        Map<String, Object> result = postJsonOrNull("/api/v1/explanations/decision", obs, correlationId);
        boolean fallbackUsed = false;
        if (result == null) {
            fallbackUsed = true;
            AiRecommendationResponse rec = aiEngineClientService.recommendAction(obs, correlationId);
            result = Map.ofEntries(
                    Map.entry("decisionId", UUID.randomUUID().toString()),
                    Map.entry("modelId", rec.modelId()),
                    Map.entry("modelVersion", rec.modelVersion()),
                    Map.entry("recommendationSource", "JAVA_HEURISTIC_FALLBACK"),
                    Map.entry("fallbackUsed", true),
                    Map.entry("selectedAction", Map.of(
                            "actionId", rec.actionId(),
                            "actionType", rec.actionType(),
                            "unitId", rec.unitId(),
                            "targetId", rec.targetId(),
                            "summary", rec.explanation())),
                    Map.entry("alternatives", List.of()),
                    Map.entry("relevantFeatures", List.of()),
                    Map.entry("explanationMethod", "JAVA_URGENCY_DISTANCE_FALLBACK"),
                    Map.entry("compatibilityStatus", "COMPATIBLE_WITH_36_NODE_AND_12_NODE"),
                    Map.entry("limitations", List.of("Python explainability service unavailable; Java heuristic fallback used.")));
        }
        String selectedId = String.valueOf(((Map<?, ?>) result.get("selectedAction")).get("actionId"));
        String source = String.valueOf(result.getOrDefault("recommendationSource", "HEURISTIC_RULE_ENGINE"));
        String modelVer = String.valueOf(result.getOrDefault("modelVersion", "1.0.0"));
        String method = String.valueOf(result.getOrDefault("explanationMethod", "DETERMINISTIC_RULE_DECOMPOSITION"));

        auditRepository.save(new AiDecisionAudit(
                UUID.randomUUID(),
                playerId,
                obs.seed(),
                selectedId,
                source,
                modelVer,
                method,
                fallbackUsed));
        return result;
    }

    public Map<String, Object> explainAttribution(Map<String, Object> payload, String correlationId) {
        Map<String, Object> res = postJsonOrNull("/api/v1/explanations/attribution", payload, correlationId);
        if (res != null) {
            return res;
        }
        return Map.of(
                "modelId", String.valueOf(payload.getOrDefault("modelId", "maskable-ppo-v1")),
                "modelStatus", "NEURAL_MODEL_UNAVAILABLE",
                "fallbackUsed", true,
                "attributionMethod", "UNAVAILABLE_FALLBACK",
                "contributions", List.of(),
                "limitations", List.of("Python AI engine unavailable; neural attribution cannot be computed."));
    }

    public Map<String, Object> compareActions(Map<String, Object> payload, String correlationId) {
        Map<String, Object> res = postJsonOrNull("/api/v1/explanations/compare", payload, correlationId);
        if (res != null) {
            return res;
        }
        return Map.of(
                "modelId", "java-fallback",
                "alternatives", List.of(),
                "note", "Python AI action-ranking service unavailable.");
    }

    public Map<String, Object> evaluateCounterfactuals(Map<String, Object> payload, String correlationId) {
        Map<String, Object> res = postJsonOrNull("/api/v1/counterfactuals/evaluate", payload, correlationId);
        if (res != null) {
            return res;
        }
        return Map.of(
                "scenarioId", String.valueOf(payload.getOrDefault("scenarioId", "operation-rising-waters")),
                "fallbackUsed", true,
                "branches", Map.of(),
                "educationalDisclaimer", "Python counterfactual simulator unavailable.");
    }

    public Map<String, Object> getMonitoringSummary() {
        if (properties.isEnabled()) {
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(properties.getBaseUrl() + "/api/v1/monitoring/summary"))
                        .timeout(Duration.ofMillis(properties.getTimeoutMs()))
                        .GET()
                        .build();
                HttpResponse<String> resp = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200) {
                    return objectMapper.readValue(resp.body(), MAP_TYPE);
                }
            } catch (Exception ex) {
                if (ex instanceof InterruptedException) {
                    Thread.currentThread().interrupt();
                }
            }
        }
        return Map.of(
                "pythonServiceReachable", false,
                "inferenceRequests", 0,
                "heuristicFallbacks", 0,
                "medianInferenceMs", 0.0);
    }

    @Transactional(readOnly = true)
    public List<AiDecisionAudit> listRecentAudits(UUID playerId) {
        return auditRepository.findTop20ByPlayerIdOrderByCreatedAtDesc(playerId);
    }

    private Map<String, Object> postJsonOrNull(String path, Object payload, String correlationId) {
        if (!properties.isEnabled()) {
            return null;
        }
        try {
            String corrId = (correlationId != null && !correlationId.isBlank())
                    ? correlationId
                    : UUID.randomUUID().toString();
            String body = objectMapper.writeValueAsString(payload);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getBaseUrl() + path))
                    .timeout(Duration.ofMillis(Math.max(properties.getTimeoutMs(), 600L)))
                    .header("Content-Type", "application/json")
                    .header("X-Correlation-Id", corrId)
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> resp = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200) {
                return objectMapper.readValue(resp.body(), MAP_TYPE);
            }
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
        }
        return null;
    }
}
