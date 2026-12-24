package com.crisisverse.achievement.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "player_achievements")
public class PlayerAchievement {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "achievement_id", nullable = false, length = 60)
    private String achievementId;

    @Column(nullable = false, length = 30)
    private String source;

    @Column(name = "progress_percent", nullable = false)
    private int progressPercent;

    @Column(name = "unlocked_at", nullable = false)
    private Instant unlockedAt;

    protected PlayerAchievement() {}

    public PlayerAchievement(
            String id, String userId, String achievementId, String source, int progressPercent, Instant now) {
        this.id = id;
        this.userId = userId;
        this.achievementId = achievementId;
        this.source = source;
        this.progressPercent = progressPercent;
        this.unlockedAt = now;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getAchievementId() { return achievementId; }
    public String getSource() { return source; }
    public int getProgressPercent() { return progressPercent; }
    public Instant getUnlockedAt() { return unlockedAt; }
}
