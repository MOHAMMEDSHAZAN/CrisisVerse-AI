package com.crisisverse.player.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "player_profiles")
public class PlayerProfile {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, unique = true, length = 36)
    private String userId;

    @Column(name = "experience_points", nullable = false)
    private int experiencePoints;

    @Column(name = "player_level", nullable = false)
    private int playerLevel;

    @Column(name = "preferred_difficulty", nullable = false, length = 20)
    private String preferredDifficulty;

    @Column(name = "game_preferences_json", nullable = false, length = 1000)
    private String gamePreferencesJson;

    @Column(name = "avatar_id", nullable = false, length = 40)
    private String avatarId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected PlayerProfile() {}

    public PlayerProfile(String id, String userId, Instant now) {
        this.id = id;
        this.userId = userId;
        this.experiencePoints = 0;
        this.playerLevel = 1;
        this.preferredDifficulty = "INTERMEDIATE";
        this.gamePreferencesJson = "{\"soundEnabled\":true,\"graphicsQuality\":\"MEDIUM\",\"showTooltips\":true}";
        this.avatarId = "avatar-responder";
        this.createdAt = now;
        this.updatedAt = now;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public int getExperiencePoints() { return experiencePoints; }
    public int getPlayerLevel() { return playerLevel; }
    public String getPreferredDifficulty() { return preferredDifficulty; }
    public String getGamePreferencesJson() { return gamePreferencesJson; }
    public String getAvatarId() { return avatarId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public long getVersion() { return version; }

    public void applyProgression(int xpDelta, int newLevel) {
        this.experiencePoints = Math.max(0, this.experiencePoints + xpDelta);
        this.playerLevel = Math.max(1, newLevel);
        this.updatedAt = Instant.now();
    }

    public void setPreferredDifficulty(String preferredDifficulty) {
        this.preferredDifficulty = preferredDifficulty;
        this.updatedAt = Instant.now();
    }

    public void setGamePreferencesJson(String gamePreferencesJson) {
        this.gamePreferencesJson = gamePreferencesJson;
        this.updatedAt = Instant.now();
    }

    public void setAvatarId(String avatarId) {
        this.avatarId = avatarId;
        this.updatedAt = Instant.now();
    }
}
