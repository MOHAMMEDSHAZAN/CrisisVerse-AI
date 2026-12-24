package com.crisisverse.campaign.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "player_campaign_progress")
public class PlayerCampaignProgress {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "mission_id", nullable = false, length = 60)
    private String missionId;

    @Column(nullable = false)
    private boolean completed;

    @Column(name = "verified_completed", nullable = false)
    private boolean verifiedCompleted;

    @Column(name = "best_reported_score", nullable = false)
    private int bestReportedScore;

    @Column(name = "best_verified_score", nullable = false)
    private int bestVerifiedScore;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected PlayerCampaignProgress() {}

    public PlayerCampaignProgress(String id, String userId, String missionId) {
        this.id = id;
        this.userId = userId;
        this.missionId = missionId;
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getMissionId() { return missionId; }
    public boolean isCompleted() { return completed; }
    public boolean isVerifiedCompleted() { return verifiedCompleted; }
    public int getBestReportedScore() { return bestReportedScore; }
    public int getBestVerifiedScore() { return bestVerifiedScore; }
    public int getAttemptCount() { return attemptCount; }

    public void incrementAttempts() {
        this.attemptCount++;
        this.updatedAt = Instant.now();
    }

    public void recordReportedOutcome(boolean isCompleted, int score) {
        if (isCompleted) this.completed = true;
        if (score > this.bestReportedScore) this.bestReportedScore = score;
        this.updatedAt = Instant.now();
    }

    public void recordVerifiedOutcome(boolean isCompleted, int score) {
        if (isCompleted) {
            this.completed = true;
            this.verifiedCompleted = true;
        }
        if (score > this.bestVerifiedScore) this.bestVerifiedScore = score;
        if (score > this.bestReportedScore) this.bestReportedScore = score;
        this.updatedAt = Instant.now();
    }
}
