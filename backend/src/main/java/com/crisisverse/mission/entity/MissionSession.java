package com.crisisverse.mission.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "mission_sessions")
public class MissionSession {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "mission_id", nullable = false, length = 60)
    private String missionId;

    @Column(name = "scenario_version", nullable = false, length = 20)
    private String scenarioVersion;

    @Column(name = "engine_version", nullable = false, length = 20)
    private String engineVersion;

    @Column(nullable = false)
    private long seed;

    @Column(name = "game_mode", nullable = false, length = 20)
    private String gameMode;

    @Column(nullable = false, length = 20)
    private String difficulty;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MissionSessionStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "reported_civilians_rescued")
    private Integer reportedCiviliansRescued;

    @Column(name = "reported_civilians_lost")
    private Integer reportedCiviliansLost;

    @Column(name = "reported_objectives_completed")
    private Integer reportedObjectivesCompleted;

    @Column(name = "reported_duration_sec")
    private Double reportedDurationSec;

    @Column(name = "reported_resource_efficiency")
    private Integer reportedResourceEfficiency;

    @Column(name = "reported_score")
    private Integer reportedScore;

    @Column(name = "idempotency_key", unique = true, length = 80)
    private String idempotencyKey;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected MissionSession() {}

    public MissionSession(
            String id,
            String userId,
            String missionId,
            String scenarioVersion,
            String engineVersion,
            long seed,
            String gameMode,
            String difficulty,
            Instant now) {
        this.id = id;
        this.userId = userId;
        this.missionId = missionId;
        this.scenarioVersion = scenarioVersion;
        this.engineVersion = engineVersion;
        this.seed = seed;
        this.gameMode = gameMode;
        this.difficulty = difficulty;
        this.status = MissionSessionStatus.CREATED;
        this.verificationStatus = VerificationStatus.UNVERIFIED;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getMissionId() { return missionId; }
    public String getScenarioVersion() { return scenarioVersion; }
    public String getEngineVersion() { return engineVersion; }
    public long getSeed() { return seed; }
    public String getGameMode() { return gameMode; }
    public String getDifficulty() { return difficulty; }
    public MissionSessionStatus getStatus() { return status; }
    public VerificationStatus getVerificationStatus() { return verificationStatus; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public Integer getReportedCiviliansRescued() { return reportedCiviliansRescued; }
    public Integer getReportedCiviliansLost() { return reportedCiviliansLost; }
    public Integer getReportedObjectivesCompleted() { return reportedObjectivesCompleted; }
    public Double getReportedDurationSec() { return reportedDurationSec; }
    public Integer getReportedResourceEfficiency() { return reportedResourceEfficiency; }
    public Integer getReportedScore() { return reportedScore; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void markStarted(Instant now) {
        this.status = MissionSessionStatus.IN_PROGRESS;
        this.startedAt = now;
        this.updatedAt = now;
    }

    public void markAbandoned(Instant now) {
        this.status = MissionSessionStatus.ABANDONED;
        this.completedAt = now;
        this.updatedAt = now;
    }

    public void submitOutcome(
            boolean success,
            int civiliansRescued,
            int civiliansLost,
            int objectivesCompleted,
            double durationSec,
            int resourceEfficiency,
            int reportedScore,
            String idempotencyKey,
            Instant now) {
        this.status = success ? MissionSessionStatus.COMPLETED : MissionSessionStatus.FAILED;
        this.verificationStatus = VerificationStatus.UNVERIFIED;
        this.reportedCiviliansRescued = civiliansRescued;
        this.reportedCiviliansLost = civiliansLost;
        this.reportedObjectivesCompleted = objectivesCompleted;
        this.reportedDurationSec = durationSec;
        this.reportedResourceEfficiency = resourceEfficiency;
        this.reportedScore = reportedScore;
        this.idempotencyKey = idempotencyKey;
        this.completedAt = now;
        this.updatedAt = now;
    }

    public void markVerified(Instant now) {
        this.verificationStatus = VerificationStatus.VERIFIED;
        this.updatedAt = now;
    }
}
