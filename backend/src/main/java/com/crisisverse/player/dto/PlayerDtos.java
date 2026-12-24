package com.crisisverse.player.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class PlayerDtos {
    private PlayerDtos() {}

    public record GamePreferences(
            Boolean soundEnabled,
            @Pattern(regexp = "LOW|MEDIUM|HIGH", message = "graphicsQuality must be LOW, MEDIUM, or HIGH")
            String graphicsQuality,
            Boolean showTooltips) {}

    public record UpdatePlayerProfileRequest(
            @Size(min = 2, max = 60) String displayName,
            @Pattern(
                    regexp = "BEGINNER|INTERMEDIATE|ADVANCED|EXPERT|ADAPTIVE",
                    message = "preferredDifficulty must be BEGINNER, INTERMEDIATE, ADVANCED, EXPERT, or ADAPTIVE")
            String preferredDifficulty,
            @Pattern(
                    regexp = "avatar-responder|avatar-commander|avatar-medic|avatar-engineer|avatar-analyst",
                    message = "Unsupported avatarId")
            String avatarId,
            @Valid GamePreferences gamePreferences) {}

    public record PlayerProfileView(
            String profileId,
            String userId,
            String username,
            String displayName,
            int experiencePoints,
            int playerLevel,
            String preferredDifficulty,
            String avatarId,
            GamePreferences gamePreferences,
            Instant createdAt,
            Instant updatedAt) {}

    public record PlayerStatisticsView(
            long totalAttempts,
            long completedSubmissions,
            long failedMissions,
            long abandonedMissions,
            long verifiedCompletions,
            long unverifiedCompletions,
            long reportedCiviliansRescued,
            long verifiedCiviliansRescued,
            int bestReportedScore,
            int bestVerifiedScore,
            double reportedSuccessRatePercent,
            long achievementCount,
            int experiencePoints,
            int playerLevel,
            String note) {}
}
