package com.crisisverse.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "championship_sessions")
public class ChampionshipSession {
    @Id
    private UUID id;

    @Column(name = "player_id", nullable = false)
    private UUID playerId;

    @Column(name = "scenario_id", nullable = false, length = 64)
    private String scenarioId;

    @Column(name = "difficulty_level", nullable = false)
    private int difficultyLevel;

    @Column(name = "match_seed", nullable = false)
    private long matchSeed;

    @Column(name = "opponent_type", nullable = false, length = 64)
    private String opponentType;

    @Column(name = "model_id", length = 64)
    private String modelId;

    @Column(name = "model_version", length = 32)
    private String modelVersion;

    @Column(name = "environment_version", nullable = false, length = 32)
    private String environmentVersion;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "human_score", nullable = false)
    private int humanScore;

    @Column(name = "ai_score", nullable = false)
    private int aiScore;

    @Column(name = "winner", nullable = false, length = 32)
    private String winner;

    @Column(name = "mixed_policy", nullable = false)
    private boolean mixedPolicy;

    @Column(name = "verification_status", nullable = false, length = 32)
    private String verificationStatus;

    @Column(name = "replay_payload", columnDefinition = "TEXT")
    private String replayPayload;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Version
    private long version;

    protected ChampionshipSession() {}

    public ChampionshipSession(
            UUID id,
            UUID playerId,
            String scenarioId,
            int difficultyLevel,
            long matchSeed,
            String opponentType,
            String modelId,
            String modelVersion,
            String environmentVersion) {
        this.id = id;
        this.playerId = playerId;
        this.scenarioId = scenarioId;
        this.difficultyLevel = difficultyLevel;
        this.matchSeed = matchSeed;
        this.opponentType = opponentType;
        this.modelId = modelId;
        this.modelVersion = modelVersion;
        this.environmentVersion = environmentVersion;
        this.status = "IN_PROGRESS";
        this.humanScore = 0;
        this.aiScore = 0;
        this.winner = "PENDING";
        this.mixedPolicy = false;
        this.verificationStatus = "UNVERIFIED";
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getPlayerId() { return playerId; }
    public String getScenarioId() { return scenarioId; }
    public int getDifficultyLevel() { return difficultyLevel; }
    public long getMatchSeed() { return matchSeed; }
    public String getOpponentType() { return opponentType; }
    public String getModelId() { return modelId; }
    public String getModelVersion() { return modelVersion; }
    public String getEnvironmentVersion() { return environmentVersion; }
    public String getStatus() { return status; }
    public int getHumanScore() { return humanScore; }
    public int getAiScore() { return aiScore; }
    public String getWinner() { return winner; }
    public boolean isMixedPolicy() { return mixedPolicy; }
    public String getVerificationStatus() { return verificationStatus; }
    public String getReplayPayload() { return replayPayload; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getCompletedAt() { return completedAt; }

    public void complete(
            int humanScore,
            int aiScore,
            String winner,
            boolean mixedPolicy,
            String replayPayload) {
        this.humanScore = humanScore;
        this.aiScore = aiScore;
        this.winner = winner;
        this.mixedPolicy = mixedPolicy;
        this.replayPayload = replayPayload;
        this.status = "COMPLETED";
        this.verificationStatus = "UNVERIFIED";
        this.completedAt = Instant.now();
    }
}
