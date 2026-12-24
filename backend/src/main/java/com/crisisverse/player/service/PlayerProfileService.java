package com.crisisverse.player.service;

import com.crisisverse.achievement.entity.Achievement;
import com.crisisverse.achievement.entity.PlayerAchievement;
import com.crisisverse.achievement.repository.AchievementRepository;
import com.crisisverse.achievement.repository.PlayerAchievementRepository;
import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.repository.UserAccountRepository;
import com.crisisverse.common.ApiException;
import com.crisisverse.mission.entity.MissionSessionStatus;
import com.crisisverse.mission.entity.VerificationStatus;
import com.crisisverse.mission.repository.MissionSessionRepository;
import com.crisisverse.player.dto.PlayerDtos;
import com.crisisverse.player.entity.PlayerProfile;
import com.crisisverse.player.repository.PlayerProfileRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlayerProfileService {
    private final PlayerProfileRepository profileRepository;
    private final UserAccountRepository userRepository;
    private final MissionSessionRepository sessionRepository;
    private final AchievementRepository achievementRepository;
    private final PlayerAchievementRepository playerAchievementRepository;
    private final ObjectMapper objectMapper;

    public PlayerProfileService(
            PlayerProfileRepository profileRepository,
            UserAccountRepository userRepository,
            MissionSessionRepository sessionRepository,
            AchievementRepository achievementRepository,
            PlayerAchievementRepository playerAchievementRepository,
            ObjectMapper objectMapper) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.achievementRepository = achievementRepository;
        this.playerAchievementRepository = playerAchievementRepository;
        this.objectMapper = objectMapper;
    }

    public record AchievementStatusView(
            String id,
            String title,
            String description,
            int xpReward,
            String category,
            boolean unlocked,
            int progressPercent,
            String source,
            Instant unlockedAt) {}

    @Transactional
    public PlayerProfile createProfileIfMissing(String userId) {
        return profileRepository.findByUserId(userId)
                .orElseGet(() -> profileRepository.save(
                        new PlayerProfile(UUID.randomUUID().toString(), userId, Instant.now())));
    }

    @Transactional(readOnly = true)
    public PlayerDtos.PlayerProfileView getProfile(String userId) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Account not found."));
        PlayerProfile profile = profileRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROFILE_NOT_FOUND", "Player profile not found."));
        return toView(user, profile);
    }

    @Transactional
    public PlayerDtos.PlayerProfileView updateProfile(String userId, PlayerDtos.UpdatePlayerProfileRequest req) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Account not found."));
        PlayerProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> profileRepository.save(
                        new PlayerProfile(UUID.randomUUID().toString(), userId, Instant.now())));

        if (req.displayName() != null && !req.displayName().isBlank()) {
            user.setDisplayName(req.displayName().trim());
            userRepository.save(user);
        }
        if (req.preferredDifficulty() != null) {
            profile.setPreferredDifficulty(req.preferredDifficulty());
        }
        if (req.avatarId() != null) {
            profile.setAvatarId(req.avatarId());
        }
        if (req.gamePreferences() != null) {
            PlayerDtos.GamePreferences existing = parsePreferences(profile.getGamePreferencesJson());
            PlayerDtos.GamePreferences merged = new PlayerDtos.GamePreferences(
                    req.gamePreferences().soundEnabled() != null
                            ? req.gamePreferences().soundEnabled()
                            : existing.soundEnabled(),
                    req.gamePreferences().graphicsQuality() != null
                            ? req.gamePreferences().graphicsQuality()
                            : existing.graphicsQuality(),
                    req.gamePreferences().showTooltips() != null
                            ? req.gamePreferences().showTooltips()
                            : existing.showTooltips());
            try {
                profile.setGamePreferencesJson(objectMapper.writeValueAsString(merged));
            } catch (Exception e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PREFERENCES", "Invalid game preferences.");
            }
        }
        profileRepository.save(profile);
        return toView(user, profile);
    }

    @Transactional(readOnly = true)
    public PlayerDtos.PlayerStatisticsView getStatistics(String userId) {
        PlayerProfile profile = profileRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROFILE_NOT_FOUND", "Player profile not found."));

        long totalAttempts = sessionRepository.countByUserId(userId);
        long completed = sessionRepository.countByUserIdAndStatus(userId, MissionSessionStatus.COMPLETED);
        long failed = sessionRepository.countByUserIdAndStatus(userId, MissionSessionStatus.FAILED);
        long abandoned = sessionRepository.countByUserIdAndStatus(userId, MissionSessionStatus.ABANDONED);
        long verifiedCompleted = sessionRepository.countByUserIdAndStatusAndVerificationStatus(
                userId, MissionSessionStatus.COMPLETED, VerificationStatus.VERIFIED);
        long unverifiedCompleted = sessionRepository.countByUserIdAndStatusAndVerificationStatus(
                userId, MissionSessionStatus.COMPLETED, VerificationStatus.UNVERIFIED);

        long reportedRescued = sessionRepository.sumReportedCiviliansRescued(userId);
        long verifiedRescued = sessionRepository.sumVerifiedCiviliansRescued(userId);
        int bestReportedScore = sessionRepository.maxReportedScore(userId);
        int bestVerifiedScore = sessionRepository.maxVerifiedScore(userId);

        long finishedCount = completed + failed;
        double successRate = finishedCount == 0
                ? 0.0
                : Math.round(((double) completed / finishedCount) * 1000.0) / 10.0;

        long achievementCount = playerAchievementRepository.countByUserId(userId);

        return new PlayerDtos.PlayerStatisticsView(
                totalAttempts,
                completed,
                failed,
                abandoned,
                verifiedCompleted,
                unverifiedCompleted,
                reportedRescued,
                verifiedRescued,
                bestReportedScore,
                bestVerifiedScore,
                successRate,
                achievementCount,
                profile.getExperiencePoints(),
                profile.getPlayerLevel(),
                "Client-reported outcomes are stored as UNVERIFIED until server-side replay verification is enabled.");
    }

    @Transactional(readOnly = true)
    public List<AchievementStatusView> getAchievements(String userId) {
        List<Achievement> all = achievementRepository.findAll();
        Map<String, PlayerAchievement> unlocked = playerAchievementRepository.findAllByUserId(userId)
                .stream()
                .collect(Collectors.toMap(PlayerAchievement::getAchievementId, pa -> pa));

        return all.stream().map(a -> {
            PlayerAchievement pa = unlocked.get(a.getId());
            return new AchievementStatusView(
                    a.getId(),
                    a.getTitle(),
                    a.getDescription(),
                    a.getXpReward(),
                    a.getCategory(),
                    pa != null,
                    pa != null ? pa.getProgressPercent() : 0,
                    pa != null ? pa.getSource() : null,
                    pa != null ? pa.getUnlockedAt() : null);
        }).toList();
    }

    private PlayerDtos.PlayerProfileView toView(UserAccount user, PlayerProfile p) {
        return new PlayerDtos.PlayerProfileView(
                p.getId(),
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                p.getExperiencePoints(),
                p.getPlayerLevel(),
                p.getPreferredDifficulty(),
                p.getAvatarId(),
                parsePreferences(p.getGamePreferencesJson()),
                p.getCreatedAt(),
                p.getUpdatedAt());
    }

    private PlayerDtos.GamePreferences parsePreferences(String json) {
        try {
            return objectMapper.readValue(json, PlayerDtos.GamePreferences.class);
        } catch (Exception e) {
            return new PlayerDtos.GamePreferences(true, "MEDIUM", true);
        }
    }
}
