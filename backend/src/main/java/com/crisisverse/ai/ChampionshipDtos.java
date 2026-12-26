package com.crisisverse.ai;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ChampionshipDtos {
    private ChampionshipDtos() {}

    public record NeuralPredictRequest(
            @NotBlank @Size(max = 64) String modelId,
            @NotNull Map<String, Object> observation,
            @NotNull @Size(min = 79, max = 79) List<Boolean> actionMask) {}

    public record NeuralPredictResponse(
            String modelId,
            String modelVersion,
            String observationSchemaVersion,
            String actionSchemaVersion,
            int actionId,
            String commandType,
            Integer vehicleIndex,
            Integer targetIndex,
            boolean actionValid,
            double inferenceMs,
            String modelStatus,
            boolean fallbackUsed,
            String fallbackReason,
            boolean isTrainedNeuralPrediction) {}

    public record ExperimentalModelInfo(
            String modelId,
            String algorithm,
            String modelVersion,
            String status,
            boolean compatibleWith12NodeArena,
            boolean compatibleWith36NodeCity,
            String note) {}

    public record CreateChampionshipRequest(
            @NotBlank @Size(max = 64) String scenarioId,
            @Min(1) @Max(5) int difficultyLevel,
            long matchSeed,
            @NotBlank @Size(max = 64) String opponentType,
            @Size(max = 64) String modelId,
            @Size(max = 32) String modelVersion) {}

    public record CompleteChampionshipRequest(
            @Min(0) int humanScore,
            @Min(0) int aiScore,
            @NotBlank @Size(max = 32) String winner,
            boolean mixedPolicy,
            @Size(max = 65535) String replayPayload) {}

    public record ChampionshipSessionResponse(
            UUID id,
            String scenarioId,
            int difficultyLevel,
            long matchSeed,
            String opponentType,
            String modelId,
            String modelVersion,
            String environmentVersion,
            String status,
            int humanScore,
            int aiScore,
            String winner,
            boolean mixedPolicy,
            String verificationStatus,
            Instant createdAt,
            Instant completedAt) {}
}
