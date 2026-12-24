package com.crisisverse.campaign.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "campaign_missions")
public class CampaignMission {
    @Id
    @Column(length = 60)
    private String id;

    @Column(name = "mission_code", nullable = false, unique = true, length = 16)
    private String missionCode;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false, length = 500)
    private String description;

    @Column(name = "disaster_type", nullable = false, length = 30)
    private String disasterType;

    @Column(nullable = false, length = 20)
    private String difficulty;

    @Column(name = "objectives_json", nullable = false, length = 2000)
    private String objectivesJson;

    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;

    @Column(name = "scenario_version", nullable = false, length = 20)
    private String scenarioVersion;

    @Column(name = "prerequisite_mission_id", length = 60)
    private String prerequisiteMissionId;

    @Column(name = "supported_modes", nullable = false, length = 120)
    private String supportedModes;

    @Column(nullable = false)
    private boolean available;

    protected CampaignMission() {}

    public CampaignMission(
            String id,
            String missionCode,
            String title,
            String description,
            String disasterType,
            String difficulty,
            String objectivesJson,
            int durationSeconds,
            String scenarioVersion,
            String prerequisiteMissionId,
            String supportedModes,
            boolean available) {
        this.id = id;
        this.missionCode = missionCode;
        this.title = title;
        this.description = description;
        this.disasterType = disasterType;
        this.difficulty = difficulty;
        this.objectivesJson = objectivesJson;
        this.durationSeconds = durationSeconds;
        this.scenarioVersion = scenarioVersion;
        this.prerequisiteMissionId = prerequisiteMissionId;
        this.supportedModes = supportedModes;
        this.available = available;
    }

    public String getId() { return id; }
    public String getMissionCode() { return missionCode; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getDisasterType() { return disasterType; }
    public String getDifficulty() { return difficulty; }
    public String getObjectivesJson() { return objectivesJson; }
    public int getDurationSeconds() { return durationSeconds; }
    public String getScenarioVersion() { return scenarioVersion; }
    public String getPrerequisiteMissionId() { return prerequisiteMissionId; }
    public String getSupportedModes() { return supportedModes; }
    public boolean isAvailable() { return available; }
}
