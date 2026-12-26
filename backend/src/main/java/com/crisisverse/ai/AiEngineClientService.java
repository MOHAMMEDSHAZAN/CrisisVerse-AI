package com.crisisverse.ai;

import com.crisisverse.ai.AiBridgeDtos.AiRecommendationResponse;
import com.crisisverse.ai.AiBridgeDtos.AiStatusResponse;
import com.crisisverse.ai.AiBridgeDtos.CandidateActionV1;
import com.crisisverse.ai.AiBridgeDtos.HazardStateV1;
import com.crisisverse.ai.AiBridgeDtos.ObservationStateV1;
import com.crisisverse.ai.AiBridgeDtos.PythonRecommendationPayload;
import com.crisisverse.ai.AiBridgeDtos.UnitStateV1;
import com.crisisverse.ai.ChampionshipDtos.ExperimentalModelInfo;
import com.crisisverse.ai.ChampionshipDtos.NeuralPredictRequest;
import com.crisisverse.ai.ChampionshipDtos.NeuralPredictResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class AiEngineClientService {
    private static final Logger log = LoggerFactory.getLogger(AiEngineClientService.class);

    public enum CircuitState {
        CLOSED,
        OPEN,
        HALF_OPEN
    }

    private final AiEngineProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final AtomicReference<CircuitState> circuitState = new AtomicReference<>(CircuitState.CLOSED);
    private final AtomicInteger consecutiveFailures = new AtomicInteger(0);
    private final AtomicLong openedAtEpochMs = new AtomicLong(0L);

    public AiEngineClientService(AiEngineProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofMillis(properties.getTimeoutMs()))
                .build();
    }

    public AiRecommendationResponse recommendAction(ObservationStateV1 observation, String correlationId) {
        String corrId = (correlationId != null && !correlationId.isBlank())
                ? correlationId
                : UUID.randomUUID().toString();

        if (!properties.isEnabled()) {
            return buildHeuristicFallback(
                    observation,
                    corrId,
                    "DISABLED",
                    "Python AI engine disabled in configuration; using deterministic Java heuristic fallback.");
        }

        CircuitState current = circuitState.get();
        if (current == CircuitState.OPEN) {
            long elapsed = System.currentTimeMillis() - openedAtEpochMs.get();
            if (elapsed < properties.getOpenCooldownMs()) {
                return buildHeuristicFallback(
                        observation,
                        corrId,
                        CircuitState.OPEN.name(),
                        "AI engine circuit breaker OPEN; returning immediate deterministic Java heuristic fallback.");
            }
            circuitState.compareAndSet(CircuitState.OPEN, CircuitState.HALF_OPEN);
        }

        try {
            String body = objectMapper.writeValueAsString(observation);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getBaseUrl() + "/api/v1/actions/recommend"))
                    .timeout(Duration.ofMillis(properties.getTimeoutMs()))
                    .header("Content-Type", "application/json")
                    .header("X-Correlation-Id", corrId)
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                PythonRecommendationPayload payload =
                        objectMapper.readValue(response.body(), PythonRecommendationPayload.class);
                consecutiveFailures.set(0);
                circuitState.set(CircuitState.CLOSED);
                return new AiRecommendationResponse(
                        payload.modelId(),
                        payload.modelVersion(),
                        payload.recommendationType(),
                        payload.isTrainedModel(),
                        payload.actionId(),
                        payload.actionType(),
                        payload.unitId(),
                        payload.targetId(),
                        payload.confidence(),
                        payload.expectedRewardDelta(),
                        payload.inferenceMs(),
                        payload.explanation(),
                        payload.correlationId() != null ? payload.correlationId() : corrId,
                        "PYTHON_AI_ENGINE",
                        false,
                        CircuitState.CLOSED.name());
            }

            recordFailure("HTTP " + response.statusCode() + " from Python AI engine");
            return buildHeuristicFallback(
                    observation,
                    corrId,
                    circuitState.get().name(),
                    "Python AI engine returned HTTP " + response.statusCode()
                            + "; using deterministic Java heuristic fallback.");
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            recordFailure(ex.getClass().getSimpleName() + ": " + ex.getMessage());
            return buildHeuristicFallback(
                    observation,
                    corrId,
                    circuitState.get().name(),
                    "Python AI engine unavailable or timed out (" + properties.getTimeoutMs()
                            + " ms budget); using deterministic Java heuristic fallback.");
        }
    }

    public AiStatusResponse getStatus() {
        boolean healthy = false;
        if (properties.isEnabled()) {
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(properties.getBaseUrl() + "/api/v1/health"))
                        .timeout(Duration.ofMillis(properties.getTimeoutMs()))
                        .GET()
                        .build();
                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                healthy = response.statusCode() == 200;
            } catch (Exception ex) {
                if (ex instanceof InterruptedException) {
                    Thread.currentThread().interrupt();
                }
                healthy = false;
            }
        }
        return new AiStatusResponse(
                properties.isEnabled(),
                properties.getBaseUrl(),
                properties.getTimeoutMs(),
                properties.isEnabled() ? circuitState.get().name() : "DISABLED",
                consecutiveFailures.get(),
                healthy);
    }

    public List<ExperimentalModelInfo> listExperimentalModels() {
        return List.of(
                new ExperimentalModelInfo(
                        "maskable-ppo-v1",
                        "MASKABLE_PPO",
                        "1.0.0",
                        "PILOT_TRAINED",
                        true,
                        false,
                        "Primary 12-node masked PPO candidate (experimental; incompatible with 36-node city)."),
                new ExperimentalModelInfo(
                        "ppo-unmasked-v1",
                        "PPO",
                        "1.0.0",
                        "PILOT_TRAINED",
                        true,
                        false,
                        "Unmasked PPO baseline for 12-node Training Arena."),
                new ExperimentalModelInfo(
                        "dqn-unmasked-v1",
                        "DQN",
                        "1.0.0",
                        "PILOT_TRAINED",
                        true,
                        false,
                        "Unmasked DQN baseline for 12-node Training Arena."));
    }

    public NeuralPredictResponse predictNeuralArena(NeuralPredictRequest req, String correlationId) {
        String corrId = (correlationId != null && !correlationId.isBlank())
                ? correlationId
                : UUID.randomUUID().toString();
        if (!properties.isEnabled()) {
            return neuralFallback(req, "Python AI engine disabled; using explicit heuristic fallback.");
        }
        CircuitState current = circuitState.get();
        if (current == CircuitState.OPEN) {
            long elapsed = System.currentTimeMillis() - openedAtEpochMs.get();
            if (elapsed < properties.getOpenCooldownMs()) {
                return neuralFallback(req, "AI engine circuit breaker OPEN; using explicit heuristic fallback.");
            }
            circuitState.compareAndSet(CircuitState.OPEN, CircuitState.HALF_OPEN);
        }
        try {
            String body = objectMapper.writeValueAsString(req);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getBaseUrl() + "/api/v1/inference/predict"))
                    .timeout(Duration.ofMillis(properties.getTimeoutMs()))
                    .header("Content-Type", "application/json")
                    .header("X-Correlation-Id", corrId)
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                consecutiveFailures.set(0);
                circuitState.set(CircuitState.CLOSED);
                return objectMapper.readValue(response.body(), NeuralPredictResponse.class);
            }
            recordFailure("HTTP " + response.statusCode() + " from neural inference");
            return neuralFallback(req, "Neural inference returned HTTP " + response.statusCode() + ".");
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            recordFailure(ex.getClass().getSimpleName() + ": " + ex.getMessage());
            return neuralFallback(req, "Neural inference unavailable or timed out.");
        }
    }

    private NeuralPredictResponse neuralFallback(NeuralPredictRequest req, String reason) {
        int chosen = 78;
        List<Boolean> mask = req.actionMask();
        for (int i = 0; i < 78 && i < mask.size(); i++) {
            if (Boolean.TRUE.equals(mask.get(i))) {
                chosen = i;
                break;
            }
        }
        String cmd = chosen == 78 ? "WAIT" : (chosen < 48 ? "DISPATCH_TASK" : (chosen < 72 ? "EVACUATE_TO_FACILITY" : "ALLOCATE_SUPPLIES"));
        Integer vIdx = chosen == 78 ? null : (chosen < 48 ? chosen / 8 : (chosen < 72 ? (chosen - 48) / 4 : chosen - 72));
        Integer tIdx = chosen == 78 ? null : (chosen < 48 ? chosen % 8 : (chosen < 72 ? (chosen - 48) % 4 : null));
        return new NeuralPredictResponse(
                req.modelId(),
                "unavailable",
                "1.0.0",
                "Discrete(79)",
                chosen,
                cmd,
                vIdx,
                tIdx,
                true,
                0.1,
                "NEURAL_MODEL_UNAVAILABLE",
                true,
                reason,
                false);
    }

    private void recordFailure(String reason) {
        int failures = consecutiveFailures.incrementAndGet();
        if (circuitState.get() == CircuitState.HALF_OPEN || failures >= properties.getFailureThreshold()) {
            circuitState.set(CircuitState.OPEN);
            openedAtEpochMs.set(System.currentTimeMillis());
        }
        log.warn("AI engine call failed (failures={}, state={}): {}", failures, circuitState.get(), reason);
    }

    private AiRecommendationResponse buildHeuristicFallback(
            ObservationStateV1 observation, String corrId, String stateLabel, String reason) {
        long startNs = System.nanoTime();
        List<CandidateActionV1> permitted = observation.validActionMask().stream()
                .filter(CandidateActionV1::permitted)
                .toList();
        if (permitted.isEmpty()) {
            throw new IllegalArgumentException("validActionMask must contain at least one permitted action");
        }

        Map<String, UnitStateV1> unitsById = observation.units() == null
                ? Map.of()
                : observation.units().stream().collect(Collectors.toMap(UnitStateV1::id, u -> u, (a, b) -> a));
        Map<String, HazardStateV1> hazardsById = observation.hazards() == null
                ? Map.of()
                : observation.hazards().stream().collect(Collectors.toMap(HazardStateV1::id, h -> h, (a, b) -> a));

        CandidateActionV1 best = permitted.get(0);
        double bestScore = Double.NEGATIVE_INFINITY;
        for (CandidateActionV1 candidate : permitted) {
            double score = scoreCandidate(candidate, unitsById, hazardsById);
            if (score > bestScore) {
                bestScore = score;
                best = candidate;
            }
        }

        double elapsedMs = Math.round(((System.nanoTime() - startNs) / 1_000_000.0) * 1000.0) / 1000.0;
        double confidence = Math.min(0.95, Math.max(0.35, 0.50 + Math.max(0.0, bestScore) * 0.2));

        return new AiRecommendationResponse(
                "java-heuristic-fallback-v1",
                "1.0.0",
                "HEURISTIC_BASELINE",
                false,
                best.actionId(),
                best.actionType(),
                best.unitId(),
                best.targetId(),
                Math.round(confidence * 1000.0) / 1000.0,
                Math.round(Math.max(0.0, bestScore) * 1000.0) / 1000.0,
                elapsedMs,
                reason,
                corrId,
                "JAVA_HEURISTIC_FALLBACK",
                true,
                stateLabel);
    }

    private double scoreCandidate(
            CandidateActionV1 candidate,
            Map<String, UnitStateV1> unitsById,
            Map<String, HazardStateV1> hazardsById) {
        if ("HOLD".equals(candidate.actionType())) {
            return 0.05;
        }
        UnitStateV1 unit = unitsById.get(candidate.unitId());
        HazardStateV1 hazard = hazardsById.get(candidate.targetId());
        if (unit != null && hazard != null) {
            double distance = Math.hypot(unit.x() - hazard.x(), unit.y() - hazard.y());
            double urgency = hazard.severity() * (1.0 + hazard.civiliansAtRisk() / 50.0);
            return (urgency * 10.0) / (1.0 + distance / 100.0);
        }
        return 0.25;
    }
}
