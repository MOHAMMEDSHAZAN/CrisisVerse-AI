package com.crisisverse.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ai_decision_audits")
public class AiDecisionAudit {
    @Id
    private UUID id;

    @Column(name = "player_id", nullable = false)
    private UUID playerId;

    @Column(name = "simulation_seed", nullable = false)
    private long simulationSeed;

    @Column(name = "selected_action", nullable = false, length = 64)
    private String selectedAction;

    @Column(name = "recommendation_source", nullable = false, length = 64)
    private String recommendationSource;

    @Column(name = "model_version", nullable = false, length = 32)
    private String modelVersion;

    @Column(name = "explanation_method", nullable = false, length = 64)
    private String explanationMethod;

    @Column(name = "fallback_used", nullable = false)
    private boolean fallbackUsed;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AiDecisionAudit() {}

    public AiDecisionAudit(
            UUID id,
            UUID playerId,
            long simulationSeed,
            String selectedAction,
            String recommendationSource,
            String modelVersion,
            String explanationMethod,
            boolean fallbackUsed) {
        this.id = id;
        this.playerId = playerId;
        this.simulationSeed = simulationSeed;
        this.selectedAction = selectedAction;
        this.recommendationSource = recommendationSource;
        this.modelVersion = modelVersion;
        this.explanationMethod = explanationMethod;
        this.fallbackUsed = fallbackUsed;
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getPlayerId() { return playerId; }
    public long getSimulationSeed() { return simulationSeed; }
    public String getSelectedAction() { return selectedAction; }
    public String getRecommendationSource() { return recommendationSource; }
    public String getModelVersion() { return modelVersion; }
    public String getExplanationMethod() { return explanationMethod; }
    public boolean isFallbackUsed() { return fallbackUsed; }
    public Instant getCreatedAt() { return createdAt; }
}
