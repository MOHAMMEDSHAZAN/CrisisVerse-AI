package com.crisisverse.savegame.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "saved_games")
public class SavedGame {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "mission_session_id", length = 36)
    private String missionSessionId;

    @Column(name = "save_name", nullable = false, length = 100)
    private String saveName;

    @Enumerated(EnumType.STRING)
    @Column(name = "slot_type", nullable = false, length = 20)
    private SaveSlotType slotType;

    @Column(name = "slot_key", nullable = false, length = 60)
    private String slotKey;

    @Column(name = "mission_id", nullable = false, length = 60)
    private String missionId;

    @Column(name = "scenario_seed", nullable = false)
    private long scenarioSeed;

    @Column(nullable = false, length = 20)
    private String difficulty;

    @Column(name = "game_mode", nullable = false, length = 20)
    private String gameMode;

    @Column(name = "simulation_tick", nullable = false)
    private int simulationTick;

    @Column(name = "engine_version", nullable = false, length = 20)
    private String engineVersion;

    @Column(name = "schema_version", nullable = false)
    private int schemaVersion;

    @Column(name = "current_revision", nullable = false)
    private int currentRevision;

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

    @Column(name = "simulation_checksum", length = 32)
    private String simulationChecksum;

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
    public String getSaveName() { return saveName; }
    public void setSaveName(String saveName) { this.saveName = saveName; }
    public SaveSlotType getSlotType() { return slotType; }
    public void setSlotType(SaveSlotType slotType) { this.slotType = slotType; }
    public String getSlotKey() { return slotKey; }
    public void setSlotKey(String slotKey) { this.slotKey = slotKey; }
    public String getMissionId() { return missionId; }
    public void setMissionId(String missionId) { this.missionId = missionId; }
    public long getScenarioSeed() { return scenarioSeed; }
    public void setScenarioSeed(long scenarioSeed) { this.scenarioSeed = scenarioSeed; }
    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
    public String getGameMode() { return gameMode; }
    public void setGameMode(String gameMode) { this.gameMode = gameMode; }
    public int getSimulationTick() { return simulationTick; }
    public void setSimulationTick(int simulationTick) { this.simulationTick = simulationTick; }
    public String getEngineVersion() { return engineVersion; }
    public void setEngineVersion(String engineVersion) { this.engineVersion = engineVersion; }
    public int getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(int schemaVersion) { this.schemaVersion = schemaVersion; }
    public int getCurrentRevision() { return currentRevision; }
    public void setCurrentRevision(int currentRevision) { this.currentRevision = currentRevision; }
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
    public String getSimulationChecksum() { return simulationChecksum; }
    public void setSimulationChecksum(String simulationChecksum) { this.simulationChecksum = simulationChecksum; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Long getVersion() { return version; }
}
