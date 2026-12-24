package com.crisisverse.mission.service;

import com.crisisverse.campaign.entity.CampaignMission;
import com.crisisverse.campaign.entity.PlayerCampaignProgress;
import com.crisisverse.campaign.repository.CampaignMissionRepository;
import com.crisisverse.campaign.repository.PlayerCampaignProgressRepository;
import com.crisisverse.campaign.service.CampaignService;
import com.crisisverse.common.ApiException;
import com.crisisverse.mission.entity.MissionSession;
import com.crisisverse.mission.entity.MissionSessionStatus;
import com.crisisverse.mission.entity.VerificationStatus;
import com.crisisverse.mission.repository.MissionSessionRepository;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MissionSessionService {
    private static final SecureRandom RNG = new SecureRandom();
    private static final String ENGINE_VERSION = "4.0.0";

    private final MissionSessionRepository sessionRepository;
    private final CampaignMissionRepository missionRepository;
    private final PlayerCampaignProgressRepository progressRepository;
    private final CampaignService campaignService;

    public MissionSessionService(
            MissionSessionRepository sessionRepository,
            CampaignMissionRepository missionRepository,
            PlayerCampaignProgressRepository progressRepository,
            CampaignService campaignService) {
        this.sessionRepository = sessionRepository;
        this.missionRepository = missionRepository;
        this.progressRepository = progressRepository;
        this.campaignService = campaignService;
    }

    public record CreateSessionRequest(
            @NotBlank String missionId,
            @NotBlank @Pattern(regexp = "CAMPAIGN|TRAINING|SANDBOX|CHAMPIONSHIP") String gameMode,
            @NotBlank @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED|EXPERT|ADAPTIVE|STANDARD|HARD|EXTREME") String difficulty,
            Long customSeed) {}

    public record CompleteSessionRequest(
            boolean success,
            @Min(0) @Max(200) int civiliansRescued,
            @Min(0) @Max(200) int civiliansLost,
            @Min(0) @Max(20) int objectivesCompleted,
            @Min(0) @Max(7200) double durationSeconds,
            @Min(0) @Max(100) int resourceEfficiency,
            @Min(0) @Max(25000) int reportedScore) {}

    public record MissionSessionView(
            String id,
            String missionId,
            String scenarioVersion,
            String engineVersion,
            long seed,
            String gameMode,
            String difficulty,
            MissionSessionStatus status,
            VerificationStatus verificationStatus,
            Instant startedAt,
            Instant completedAt,
            Integer reportedCiviliansRescued,
            Integer reportedCiviliansLost,
            Integer reportedObjectivesCompleted,
            Double reportedDurationSec,
            Integer reportedResourceEfficiency,
            Integer reportedScore,
            Instant createdAt) {}

    @Transactional
    public MissionSessionView createSession(String userId, CreateSessionRequest req) {
        CampaignMission mission = missionRepository.findById(req.missionId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "MISSION_NOT_FOUND", "Campaign mission not found."));

        campaignService.validateMissionEligibility(userId, mission, req.gameMode());

        // Server-generated seed for CAMPAIGN/CHAMPIONSHIP; optional custom seed only for SANDBOX/TRAINING
        long seed = ("SANDBOX".equals(req.gameMode()) || "TRAINING".equals(req.gameMode()))
                        && req.customSeed() != null && req.customSeed() > 0
                ? req.customSeed()
                : Math.abs(RNG.nextInt(900_000)) + 100_000L;

        Instant now = Instant.now();
        MissionSession session = new MissionSession(
                UUID.randomUUID().toString(),
                userId,
                mission.getId(),
                mission.getScenarioVersion(),
                ENGINE_VERSION,
                seed,
                req.gameMode(),
                req.difficulty(),
                now);
        MissionSession saved = sessionRepository.save(session);

        if ("CAMPAIGN".equals(req.gameMode())) {
            PlayerCampaignProgress prog = progressRepository
                    .findByUserIdAndMissionId(userId, mission.getId())
                    .orElseGet(() -> new PlayerCampaignProgress(
                            UUID.randomUUID().toString(), userId, mission.getId()));
            prog.incrementAttempts();
            progressRepository.save(prog);
        }

        return toView(saved);
    }

    @Transactional(readOnly = true)
    public MissionSessionView getSession(String userId, String sessionId) {
        return toView(loadOwnedSession(userId, sessionId, false));
    }

    @Transactional(readOnly = true)
    public Page<MissionSessionView> listSessions(String userId, Pageable pageable) {
        return sessionRepository.findAllByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(this::toView);
    }

    @Transactional
    public MissionSessionView startSession(String userId, String sessionId) {
        MissionSession session = loadOwnedSession(userId, sessionId, true);
        if (session.getStatus() != MissionSessionStatus.CREATED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "INVALID_STATE_TRANSITION",
                    "Session can only be started from CREATED state.");
        }
        session.markStarted(Instant.now());
        return toView(sessionRepository.save(session));
    }

    @Transactional
    public MissionSessionView abandonSession(String userId, String sessionId) {
        MissionSession session = loadOwnedSession(userId, sessionId, true);
        if (session.getStatus() != MissionSessionStatus.CREATED
                && session.getStatus() != MissionSessionStatus.IN_PROGRESS) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "INVALID_STATE_TRANSITION",
                    "Only CREATED or IN_PROGRESS sessions can be abandoned.");
        }
        session.markAbandoned(Instant.now());
        return toView(sessionRepository.save(session));
    }

    @Transactional
    public MissionSessionView completeSession(
            String userId, String sessionId, CompleteSessionRequest req, String idempotencyKey) {
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            var existingByKey = sessionRepository.findByIdempotencyKey(idempotencyKey);
            if (existingByKey.isPresent()) {
                MissionSession existing = existingByKey.get();
                if (!existing.getUserId().equals(userId)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Access denied.");
                }
                if (!existing.getId().equals(sessionId)) {
                    throw new ApiException(
                            HttpStatus.CONFLICT,
                            "IDEMPOTENCY_KEY_CONFLICT",
                            "Idempotency key already used for another session.");
                }
                return toView(existing);
            }
        }

        MissionSession session = loadOwnedSession(userId, sessionId, true);
        if (session.getStatus() == MissionSessionStatus.COMPLETED
                || session.getStatus() == MissionSessionStatus.FAILED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "SESSION_ALREADY_COMPLETED",
                    "Completed or failed sessions cannot be re-submitted.");
        }
        if (session.getStatus() != MissionSessionStatus.IN_PROGRESS) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "INVALID_STATE_TRANSITION",
                    "Session must be IN_PROGRESS before completion.");
        }

        // Reject impossible outcome combinations (e.g., success=true with >= 5 simulated casualties)
        if (req.success() && req.civiliansLost() >= 5) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "IMPOSSIBLE_OUTCOME",
                    "Mission cannot succeed when simulated casualties >= 5.");
        }

        Instant now = Instant.now();
        session.submitOutcome(
                req.success(),
                req.civiliansRescued(),
                req.civiliansLost(),
                req.objectivesCompleted(),
                req.durationSeconds(),
                req.resourceEfficiency(),
                req.reportedScore(),
                idempotencyKey,
                now);
        MissionSession saved = sessionRepository.save(session);

        // Update reported campaign progress only in CAMPAIGN mode (distinct from verified_completed)
        if ("CAMPAIGN".equals(session.getGameMode())) {
            PlayerCampaignProgress prog = progressRepository
                    .findByUserIdAndMissionId(userId, session.getMissionId())
                    .orElseGet(() -> new PlayerCampaignProgress(
                            UUID.randomUUID().toString(), userId, session.getMissionId()));
            prog.recordReportedOutcome(req.success(), req.reportedScore());
            progressRepository.save(prog);
        }

        return toView(saved);
    }

    private MissionSession loadOwnedSession(String userId, String sessionId, boolean forUpdate) {
        MissionSession session = (forUpdate
                        ? sessionRepository.findByIdForUpdate(sessionId)
                        : sessionRepository.findById(sessionId))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Mission session not found."));
        if (!session.getUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You do not own this session.");
        }
        return session;
    }

    public MissionSessionView toView(MissionSession s) {
        return new MissionSessionView(
                s.getId(),
                s.getMissionId(),
                s.getScenarioVersion(),
                s.getEngineVersion(),
                s.getSeed(),
                s.getGameMode(),
                s.getDifficulty(),
                s.getStatus(),
                s.getVerificationStatus(),
                s.getStartedAt(),
                s.getCompletedAt(),
                s.getReportedCiviliansRescued(),
                s.getReportedCiviliansLost(),
                s.getReportedObjectivesCompleted(),
                s.getReportedDurationSec(),
                s.getReportedResourceEfficiency(),
                s.getReportedScore(),
                s.getCreatedAt());
    }
}
