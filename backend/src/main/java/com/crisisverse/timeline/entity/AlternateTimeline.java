package com.crisisverse.timeline.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "alternate_timelines")
public class AlternateTimeline {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "parent_replay_id", nullable = false, length = 36)
    private String parentReplayId;

    @Column(name = "parent_checkpoint_id", nullable = false, length = 36)
    private String parentCheckpointId;

    @Column(name = "parent_timeline_id", length = 36)
    private String parentTimelineId;

    @Column(name = "timeline_name", nullable = false, length = 120)
    private String timelineName;

    @Column(name = "branch_tick", nullable = false)
    private int branchTick;

    @Column(name = "scenario_seed", nullable = false)
    private long scenarioSeed;

    @Column(name = "engine_version", nullable = false, length = 20)
    private String engineVersion;

    @Column(name = "schema_version", nullable = false)
    private int schemaVersion;

    @Column(name = "verification_status", nullable = false, length = 20)
    private String verificationStatus = "UNVERIFIED";

    @Column(name = "reported_original_outcome_json", nullable = false, length = 2000)
    private String reportedOriginalOutcomeJson;

    @Column(name = "reported_alternate_outcome_json", nullable = false, length = 2000)
    private String reportedAlternateOutcomeJson;

    @Column(name = "comparison_metrics_json", nullable = false, length = 2000)
    private String comparisonMetricsJson;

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
    public String getParentReplayId() { return parentReplayId; }
    public void setParentReplayId(String parentReplayId) { this.parentReplayId = parentReplayId; }
    public String getParentCheckpointId() { return parentCheckpointId; }
    public void setParentCheckpointId(String parentCheckpointId) { this.parentCheckpointId = parentCheckpointId; }
    public String getParentTimelineId() { return parentTimelineId; }
    public void setParentTimelineId(String parentTimelineId) { this.parentTimelineId = parentTimelineId; }
    public String getTimelineName() { return timelineName; }
    public void setTimelineName(String timelineName) { this.timelineName = timelineName; }
    public int getBranchTick() { return branchTick; }
    public void setBranchTick(int branchTick) { this.branchTick = branchTick; }
    public long getScenarioSeed() { return scenarioSeed; }
    public void setScenarioSeed(long scenarioSeed) { this.scenarioSeed = scenarioSeed; }
    public String getEngineVersion() { return engineVersion; }
    public void setEngineVersion(String engineVersion) { this.engineVersion = engineVersion; }
    public int getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(int schemaVersion) { this.schemaVersion = schemaVersion; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    public String getReportedOriginalOutcomeJson() { return reportedOriginalOutcomeJson; }
    public void setReportedOriginalOutcomeJson(String reportedOriginalOutcomeJson) { this.reportedOriginalOutcomeJson = reportedOriginalOutcomeJson; }
    public String getReportedAlternateOutcomeJson() { return reportedAlternateOutcomeJson; }
    public void setReportedAlternateOutcomeJson(String reportedAlternateOutcomeJson) { this.reportedAlternateOutcomeJson = reportedAlternateOutcomeJson; }
    public String getComparisonMetricsJson() { return comparisonMetricsJson; }
    public void setComparisonMetricsJson(String comparisonMetricsJson) { this.comparisonMetricsJson = comparisonMetricsJson; }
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
