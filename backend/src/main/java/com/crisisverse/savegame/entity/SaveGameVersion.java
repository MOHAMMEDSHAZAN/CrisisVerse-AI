package com.crisisverse.savegame.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "save_game_versions")
public class SaveGameVersion {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "save_game_id", nullable = false, length = 36)
    private String saveGameId;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "revision_number", nullable = false)
    private int revisionNumber;

    @Column(name = "save_name", nullable = false, length = 100)
    private String saveName;

    @Column(name = "simulation_tick", nullable = false)
    private int simulationTick;

    @Column(name = "engine_version", nullable = false, length = 20)
    private String engineVersion;

    @Column(name = "schema_version", nullable = false)
    private int schemaVersion;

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

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getSaveGameId() { return saveGameId; }
    public void setSaveGameId(String saveGameId) { this.saveGameId = saveGameId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public int getRevisionNumber() { return revisionNumber; }
    public void setRevisionNumber(int revisionNumber) { this.revisionNumber = revisionNumber; }
    public String getSaveName() { return saveName; }
    public void setSaveName(String saveName) { this.saveName = saveName; }
    public int getSimulationTick() { return simulationTick; }
    public void setSimulationTick(int simulationTick) { this.simulationTick = simulationTick; }
    public String getEngineVersion() { return engineVersion; }
    public void setEngineVersion(String engineVersion) { this.engineVersion = engineVersion; }
    public int getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(int schemaVersion) { this.schemaVersion = schemaVersion; }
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
}
