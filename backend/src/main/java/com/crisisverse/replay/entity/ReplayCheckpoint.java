package com.crisisverse.replay.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "replay_checkpoints")
public class ReplayCheckpoint {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "replay_id", nullable = false, length = 36)
    private String replayId;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "client_checkpoint_id", nullable = false, length = 64)
    private String clientCheckpointId;

    @Column(nullable = false, length = 120)
    private String label;

    @Column(name = "simulation_tick", nullable = false)
    private int simulationTick;

    @Column(name = "timestamp_sec", nullable = false)
    private double timestampSec;

    @Column(name = "prng_state", nullable = false)
    private long prngState;

    @Column(name = "simulation_checksum", nullable = false, length = 32)
    private String simulationChecksum;

    @Column(name = "command_log_length", nullable = false)
    private int commandLogLength;

    @Column(name = "checkpoint_type", nullable = false, length = 16)
    private String checkpointType;

    @Column(name = "schema_version", nullable = false)
    private int schemaVersion;

    @Column(name = "payload_compressed", nullable = false)
    private byte[] payloadCompressed;

    @Column(name = "uncompressed_size_bytes", nullable = false)
    private long uncompressedSizeBytes;

    @Column(name = "compressed_size_bytes", nullable = false)
    private long compressedSizeBytes;

    @Column(name = "content_hash", nullable = false, length = 64)
    private String contentHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getReplayId() { return replayId; }
    public void setReplayId(String replayId) { this.replayId = replayId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getClientCheckpointId() { return clientCheckpointId; }
    public void setClientCheckpointId(String clientCheckpointId) { this.clientCheckpointId = clientCheckpointId; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public int getSimulationTick() { return simulationTick; }
    public void setSimulationTick(int simulationTick) { this.simulationTick = simulationTick; }
    public double getTimestampSec() { return timestampSec; }
    public void setTimestampSec(double timestampSec) { this.timestampSec = timestampSec; }
    public long getPrngState() { return prngState; }
    public void setPrngState(long prngState) { this.prngState = prngState; }
    public String getSimulationChecksum() { return simulationChecksum; }
    public void setSimulationChecksum(String simulationChecksum) { this.simulationChecksum = simulationChecksum; }
    public int getCommandLogLength() { return commandLogLength; }
    public void setCommandLogLength(int commandLogLength) { this.commandLogLength = commandLogLength; }
    public String getCheckpointType() { return checkpointType; }
    public void setCheckpointType(String checkpointType) { this.checkpointType = checkpointType; }
    public int getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(int schemaVersion) { this.schemaVersion = schemaVersion; }
    public byte[] getPayloadCompressed() { return payloadCompressed; }
    public void setPayloadCompressed(byte[] payloadCompressed) { this.payloadCompressed = payloadCompressed; }
    public long getUncompressedSizeBytes() { return uncompressedSizeBytes; }
    public void setUncompressedSizeBytes(long uncompressedSizeBytes) { this.uncompressedSizeBytes = uncompressedSizeBytes; }
    public long getCompressedSizeBytes() { return compressedSizeBytes; }
    public void setCompressedSizeBytes(long compressedSizeBytes) { this.compressedSizeBytes = compressedSizeBytes; }
    public String getContentHash() { return contentHash; }
    public void setContentHash(String contentHash) { this.contentHash = contentHash; }
    public Instant getCreatedAt() { return createdAt; }
}
