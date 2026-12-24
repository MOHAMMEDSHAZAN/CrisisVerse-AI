package com.crisisverse.player.service;

import com.crisisverse.achievement.entity.Achievement;
import com.crisisverse.achievement.entity.PlayerAchievement;
import com.crisisverse.achievement.entity.ProgressionEvent;
import com.crisisverse.achievement.repository.AchievementRepository;
import com.crisisverse.achievement.repository.PlayerAchievementRepository;
import com.crisisverse.achievement.repository.ProgressionEventRepository;
import com.crisisverse.campaign.entity.PlayerCampaignProgress;
import com.crisisverse.campaign.repository.PlayerCampaignProgressRepository;
import com.crisisverse.common.ApiException;
import com.crisisverse.mission.entity.MissionSession;
import com.crisisverse.mission.entity.MissionSessionStatus;
import com.crisisverse.mission.entity.VerificationStatus;
import com.crisisverse.player.entity.PlayerProfile;
import com.crisisverse.player.repository.PlayerProfileRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Trusted internal server-side progression engine.
 * Only VERIFIED mission sessions may grant verified XP and server-verified achievements.
 * Note: Until Phase 6 authoritative replay verification is added, client-reported sessions
 * remain UNVERIFIED and cannot trigger verified progression rewards.
 */
@Service
public class ProgressionService {
    public static final int XP_PER_LEVEL = 500;
    private static final Map<String, String> MISSION_ACHIEVEMENT_MAP = Map.of(
            "operation-rising-waters", "flood-commander",
            "faultline-protocol", "faultline-specialist",
            "ember-cascade", "fire-suppression-expert",
            "blackout-protocol", "blackout-strategist",
            "chain-reaction", "chain-reaction-survivor");

    private final PlayerProfileRepository profileRepository;
    private final ProgressionEventRepository eventRepository;
    private final AchievementRepository achievementRepository;
    private final PlayerAchievementRepository playerAchievementRepository;
    private final PlayerCampaignProgressRepository progressRepository;

    public ProgressionService(
            PlayerProfileRepository profileRepository,
            ProgressionEventRepository eventRepository,
            AchievementRepository achievementRepository,
            PlayerAchievementRepository playerAchievementRepository,
            PlayerCampaignProgressRepository progressRepository) {
        this.profileRepository = profileRepository;
        this.eventRepository = eventRepository;
        this.achievementRepository = achievementRepository;
        this.playerAchievementRepository = playerAchievementRepository;
        this.progressRepository = progressRepository;
    }

    public static int calculateLevel(int totalXp) {
        return Math.max(1, (Math.max(0, totalXp) / XP_PER_LEVEL) + 1);
    }

    public static int calculateVerifiedMissionXp(MissionSession session) {
        if (session.getStatus() != MissionSessionStatus.COMPLETED) return 0;
        int base = 150;
        int scoreBonus = Math.min(200, (session.getReportedScore() != null ? session.getReportedScore() : 0) / 30);
        return base + scoreBonus;
    }

    @Transactional
    public void awardVerifiedMissionProgression(MissionSession session) {
        if (session.getVerificationStatus() != VerificationStatus.VERIFIED) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "UNVERIFIED_PROGRESSION_REJECTED",
                    "Unverified mission sessions cannot grant verified progression rewards.");
        }
        if (session.getStatus() != MissionSessionStatus.COMPLETED) {
            return;
        }

        String eventKey = "VERIFIED_MISSION:" + session.getId();
        if (eventRepository.existsByEventKey(eventKey)) {
            return; // Idempotent deduplication
        }

        int xpGain = calculateVerifiedMissionXp(session);
        String userId = session.getUserId();

        PlayerProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> profileRepository.save(
                        new PlayerProfile(UUID.randomUUID().toString(), userId, Instant.now())));

        int newXp = profile.getExperiencePoints() + xpGain;
        profile.applyProgression(xpGain, calculateLevel(newXp));
        profileRepository.save(profile);

        eventRepository.save(new ProgressionEvent(
                UUID.randomUUID().toString(),
                userId,
                eventKey,
                "VERIFIED_MISSION",
                session.getId(),
                xpGain));

        // Update verified campaign progress
        PlayerCampaignProgress prog = progressRepository
                .findByUserIdAndMissionId(userId, session.getMissionId())
                .orElseGet(() -> new PlayerCampaignProgress(
                        UUID.randomUUID().toString(), userId, session.getMissionId()));
        prog.recordVerifiedOutcome(
                true, session.getReportedScore() != null ? session.getReportedScore() : 0);
        progressRepository.save(prog);

        // Unlock server-verified achievements
        unlockAchievementIfEligible(userId, "first-responder", profile);
        String missionAch = MISSION_ACHIEVEMENT_MAP.get(session.getMissionId());
        if (missionAch != null) {
            unlockAchievementIfEligible(userId, missionAch, profile);
        }
        if (session.getReportedResourceEfficiency() != null && session.getReportedResourceEfficiency() >= 80) {
            unlockAchievementIfEligible(userId, "resource-optimization-expert", profile);
        }
        List<PlayerCampaignProgress> allProg = progressRepository.findAllByUserId(userId);
        long verifiedCount = allProg.stream().filter(PlayerCampaignProgress::isVerifiedCompleted).count();
        if (verifiedCount >= 5) {
            unlockAchievementIfEligible(userId, "crisis-master", profile);
        }
    }

    private void unlockAchievementIfEligible(String userId, String achievementId, PlayerProfile profile) {
        if (playerAchievementRepository.existsByUserIdAndAchievementId(userId, achievementId)) {
            return;
        }
        Achievement ach = achievementRepository.findById(achievementId).orElse(null);
        if (ach == null) return;

        String achEventKey = "VERIFIED_ACHIEVEMENT:" + userId + ":" + achievementId;
        if (eventRepository.existsByEventKey(achEventKey)) {
            return;
        }

        playerAchievementRepository.save(new PlayerAchievement(
                UUID.randomUUID().toString(),
                userId,
                achievementId,
                "SERVER_VERIFIED",
                100,
                Instant.now()));

        int nextXp = profile.getExperiencePoints() + ach.getXpReward();
        profile.applyProgression(ach.getXpReward(), calculateLevel(nextXp));
        profileRepository.save(profile);

        eventRepository.save(new ProgressionEvent(
                UUID.randomUUID().toString(),
                userId,
                achEventKey,
                "VERIFIED_ACHIEVEMENT",
                achievementId,
                ach.getXpReward()));
    }
}
