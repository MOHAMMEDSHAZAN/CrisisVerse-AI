package com.crisisverse.replay.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "replay_recordings")
public class ReplayRecording {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "mission_session_id", length = 36)
    private String missionSessionId;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(name = "mission_id", nullable = false, length = 60)
    private String missionId;

    @Column(name = "scenario_seed", nullable = false)
    private long scenarioSeed;

    @Column(name = "engine_version", nullable = false, length = 20)
    private String engineVersion;

    @Column(name = "schema_version", nullable = false)
    private int schemaVersion;

    @Column(name = "total_ticks", nullable = false)
    private int totalTicks;

    @Column(name = "duration_seconds", nullable = false)
    private double durationSeconds;

    @Column(name = "command_count", nullable = false)
    private int commandCount;

    @Column(name = "checkpoint_count", nullable = false)
    private int checkpointCount;

    @Column(name = "reported_outcome_json", nullable = false, length = 2000)
    private String reportedOutcomeJson;

    @Column(name = "verification_status", nullable = false, length = 20)
    private String verificationStatus = "UNVERIFIED";

    @Column(name = "payload_compressed", nullable = false)
    private byte[] payloadCompressed;

    @Column(name = "compression_algo", nullable = false, length = 16)
    private String compressionAlgo = "GZIP";

    @Column(name = "uncompressed_size_bytes", nullable = false)
    private long uncompressedSizeBytes;

    @Column(name = "compressed_size_bytes", nullable = false)
    private long compressedSizeBytes;

    @Column(name = "content_hash", nullable = false, length = 64)
    private String contentHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private Long version;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getMissionSessionId() { return missionSessionId; }
    public void setMissionSessionId(String missionSessionId) { this.missionSessionId = missionSessionId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getMissionId() { return missionId; }
    public void setMissionId(String missionId) { this.missionId = missionId; }
    public long getScenarioSeed() { return scenarioSeed; }
    public void setScenarioSeed(long scenarioSeed) { this.scenarioSeed = scenarioSeed; }
    public String getEngineVersion() { return engineVersion; }
    public void setEngineVersion(String engineVersion) { this.engineVersion = engineVersion; }
    public int getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(int schemaVersion) { this.schemaVersion = schemaVersion; }
    public int getTotalTicks() { return totalTicks; }
    public void setTotalTicks(int totalTicks) { this.totalTicks = totalTicks; }
    public double getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(double durationSeconds) { this.durationSeconds = durationSeconds; }
    public int getCommandCount() { return commandCount; }
    public void setCommandCount(int commandCount) { this.commandCount = commandCount; }
    public int getCheckpointCount() { return checkpointCount; }
    public void setCheckpointCount(int checkpointCount) { this.checkpointCount = checkpointCount; }
    public String getReportedOutcomeJson() { return reportedOutcomeJson; }
    public void setReportedOutcomeJson(String reportedOutcomeJson) { this.reportedOutcomeJson = reportedOutcomeJson; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    public byte[] getPayloadCompressed() { return payloadCompressed; }
    public void setPayloadCompressed(byte[] payloadCompressed) { this.payloadCompressed = payloadCompressed; }
    public String getCompressionAlgo() { return compressionAlgo; }
    public void setCompressionAlgo(String compressionAlgo) { this.compressionAlgo = compressionAlgo; }
    public long getUncompressedSizeBytes() { return uncompressedSizeBytes; }
    public void setUncompressedSizeBytes(long uncompressedSizeBytes) { this.uncompressedSizeBytes = uncompressedSizeBytes; }
    public long getCompressedSizeBytes() { return compressedSizeBytes; }
    public void setCompressedSizeBytes(long compressedSizeBytes) { this.compressedSizeBytes = compressedSizeBytes; }
    public String getContentHash() { return contentHash; }
    public void setContentHash(String contentHash) { this.contentHash = contentHash; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Long getVersion() { return version; }
}
