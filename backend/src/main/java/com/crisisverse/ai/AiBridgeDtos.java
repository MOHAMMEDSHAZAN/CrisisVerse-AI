package com.crisisverse.ai;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class AiBridgeDtos {
    private AiBridgeDtos() {}

    public record UnitStateV1(
            @NotBlank @Size(max = 64) String id,
            @NotBlank @Size(max = 32) String unitType,
            @NotBlank @Size(max = 32) String status,
            double x,
            double y,
            @DecimalMin("0.0") @DecimalMax("1.0") double fuelOrEnergy) {}

    public record HazardStateV1(
            @NotBlank @Size(max = 64) String id,
            @NotBlank @Size(max = 32) String disasterType,
            @DecimalMin("0.0") @DecimalMax("1.0") double severity,
            double x,
            double y,
            @Min(0) @Max(10000) int civiliansAtRisk) {}

    public record ShelterStateV1(
            @NotBlank @Size(max = 64) String id,
            @Min(0) @Max(100000) int availableCapacity,
            double x,
            double y) {}

    public record CandidateActionV1(
            @NotBlank @Size(max = 64) String actionId,
            @NotBlank @Size(max = 32) String actionType,
            @NotBlank @Size(max = 64) String unitId,
            @NotBlank @Size(max = 64) String targetId,
            boolean permitted) {}

    public record ObservationStateV1(
            @NotBlank String schemaVersion,
            @NotBlank @Size(max = 64) String missionId,
            @Min(0) @Max(1_000_000) int tick,
            long seed,
            @Valid @Size(max = 200) List<UnitStateV1> units,
            @Valid @Size(max = 200) List<HazardStateV1> hazards,
            @Valid @Size(max = 100) List<ShelterStateV1> shelters,
            @Valid @NotEmpty @Size(max = 500) List<CandidateActionV1> validActionMask) {}

    public record PythonRecommendationPayload(
            String modelId,
            String modelVersion,
            String recommendationType,
            boolean isTrainedModel,
            String actionId,
            String actionType,
            String unitId,
            String targetId,
            double confidence,
            double expectedRewardDelta,
            double inferenceMs,
            String explanation,
            String correlationId) {}

    public record AiRecommendationResponse(
            String modelId,
            String modelVersion,
            String recommendationType,
            boolean isTrainedModel,
            String actionId,
            String actionType,
            String unitId,
            String targetId,
            double confidence,
            double expectedRewardDelta,
            double inferenceMs,
            String explanation,
            String correlationId,
            String source,
            boolean fallbackUsed,
            String circuitState) {}

    public record AiStatusResponse(
            boolean enabled,
            String baseUrl,
            long timeoutMs,
            String circuitState,
            int consecutiveFailures,
            boolean remoteHealthy) {}
}
