package com.crisisverse.campaign.service;

import com.crisisverse.cache.CacheKeys;
import com.crisisverse.cache.CacheService;
import com.crisisverse.campaign.entity.CampaignMission;
import com.crisisverse.campaign.entity.PlayerCampaignProgress;
import com.crisisverse.campaign.repository.CampaignMissionRepository;
import com.crisisverse.campaign.repository.PlayerCampaignProgressRepository;
import com.crisisverse.common.ApiException;
import com.crisisverse.redis.RedisProperties;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CampaignService {
    private static final String CATALOG_VERSION = "v1";

    private final CampaignMissionRepository missionRepository;
    private final PlayerCampaignProgressRepository progressRepository;
    private final ObjectMapper objectMapper;
    private final CacheService cacheService;
    private final RedisProperties redisProperties;

    public CampaignService(
            CampaignMissionRepository missionRepository,
            PlayerCampaignProgressRepository progressRepository,
            ObjectMapper objectMapper,
            CacheService cacheService,
            RedisProperties redisProperties) {
        this.missionRepository = missionRepository;
        this.progressRepository = progressRepository;
        this.objectMapper = objectMapper;
        this.cacheService = cacheService;
        this.redisProperties = redisProperties;
    }

    public record MissionCatalogView(
            String id,
            String missionCode,
            String title,
            String description,
            String disasterType,
            String difficulty,
            List<String> objectives,
            int durationSeconds,
            String scenarioVersion,
            String prerequisiteMissionId,
            List<String> supportedModes,
            boolean available) {}

    public record CampaignProgressItemView(
            String missionId,
            String missionCode,
            String title,
            boolean available,
            boolean locked,
            String prerequisiteMissionId,
            boolean completed,
            boolean verifiedCompleted,
            int bestReportedScore,
            int bestVerifiedScore,
            int attemptCount) {}

    @Transactional(readOnly = true)
    public List<MissionCatalogView> listMissions() {
        String key = CacheKeys.missionsCatalog(redisProperties.getKeyPrefix(), CATALOG_VERSION);
        return cacheService.getOrLoad(
                "missions",
                key,
                redisProperties.getTtlMissionsSec(),
                new TypeReference<List<MissionCatalogView>>() {},
                () -> missionRepository.findAllByOrderByMissionCodeAsc().stream()
                        .map(this::toCatalogView)
                        .toList());
    }

    @Transactional(readOnly = true)
    public MissionCatalogView getMission(String missionId) {
        String key = CacheKeys.missionById(redisProperties.getKeyPrefix(), missionId, CATALOG_VERSION);
        return cacheService.getOrLoad(
                "mission_detail",
                key,
                redisProperties.getTtlMissionsSec(),
                new TypeReference<MissionCatalogView>() {},
                () -> {
                    CampaignMission mission = missionRepository.findById(missionId)
                            .orElseThrow(() -> new ApiException(
                                    HttpStatus.NOT_FOUND, "MISSION_NOT_FOUND", "Campaign mission not found."));
                    return toCatalogView(mission);
                });
    }

    public void evictMissionCatalog(String missionId) {
        cacheService.evictAfterCommit(
                "missions", CacheKeys.missionsCatalog(redisProperties.getKeyPrefix(), CATALOG_VERSION));
        if (missionId != null && !missionId.isBlank()) {
            cacheService.evictAfterCommit(
                    "mission_detail", CacheKeys.missionById(redisProperties.getKeyPrefix(), missionId, CATALOG_VERSION));
        }
    }

    @Transactional(readOnly = true)
    public List<CampaignProgressItemView> getPlayerProgress(String userId) {
        List<CampaignMission> missions = missionRepository.findAllByOrderByMissionCodeAsc();
        Map<String, PlayerCampaignProgress> progressMap = progressRepository.findAllByUserId(userId)
                .stream()
                .collect(Collectors.toMap(PlayerCampaignProgress::getMissionId, p -> p));

        return missions.stream().map(m -> {
            PlayerCampaignProgress prog = progressMap.get(m.getId());
            boolean locked = false;
            if (m.getPrerequisiteMissionId() != null) {
                PlayerCampaignProgress prereq = progressMap.get(m.getPrerequisiteMissionId());
                locked = prereq == null || !prereq.isCompleted();
            }
            return new CampaignProgressItemView(
                    m.getId(),
                    m.getMissionCode(),
                    m.getTitle(),
                    m.isAvailable(),
                    locked,
                    m.getPrerequisiteMissionId(),
                    prog != null && prog.isCompleted(),
                    prog != null && prog.isVerifiedCompleted(),
                    prog != null ? prog.getBestReportedScore() : 0,
                    prog != null ? prog.getBestVerifiedScore() : 0,
                    prog != null ? prog.getAttemptCount() : 0);
        }).toList();
    }

    @Transactional(readOnly = true)
    public void validateMissionEligibility(String userId, CampaignMission mission, String gameMode) {
        if (!mission.isAvailable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSION_UNAVAILABLE", "Mission is currently unavailable.");
        }
        List<String> modes = Arrays.asList(mission.getSupportedModes().split(","));
        if (!modes.contains(gameMode)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "UNSUPPORTED_GAME_MODE",
                    "Mission does not support game mode: " + gameMode);
        }
        if ("CAMPAIGN".equals(gameMode) && mission.getPrerequisiteMissionId() != null) {
            boolean prereqDone = progressRepository
                    .findByUserIdAndMissionId(userId, mission.getPrerequisiteMissionId())
                    .map(PlayerCampaignProgress::isCompleted)
                    .orElse(false);
            if (!prereqDone) {
                throw new ApiException(
                        HttpStatus.FORBIDDEN,
                        "PREREQUISITE_NOT_MET",
                        "Complete prerequisite mission " + mission.getPrerequisiteMissionId() + " first.");
            }
        }
    }

    private MissionCatalogView toCatalogView(CampaignMission m) {
        List<String> objectives;
        try {
            objectives = objectMapper.readValue(m.getObjectivesJson(), new TypeReference<>() {});
        } catch (Exception e) {
            objectives = List.of();
        }
        List<String> modes = Arrays.asList(m.getSupportedModes().split(","));
        return new MissionCatalogView(
                m.getId(),
                m.getMissionCode(),
                m.getTitle(),
                m.getDescription(),
                m.getDisasterType(),
                m.getDifficulty(),
                objectives,
                m.getDurationSeconds(),
                m.getScenarioVersion(),
                m.getPrerequisiteMissionId(),
                modes,
                m.isAvailable());
    }
}
