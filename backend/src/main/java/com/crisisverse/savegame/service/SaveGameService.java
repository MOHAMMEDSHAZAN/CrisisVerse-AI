package com.crisisverse.savegame.service;

import com.crisisverse.common.ApiException;
import com.crisisverse.mission.entity.MissionSession;
import com.crisisverse.mission.repository.MissionSessionRepository;
import com.crisisverse.savegame.entity.SaveGameVersion;
import com.crisisverse.savegame.entity.SaveSlotType;
import com.crisisverse.savegame.entity.SavedGame;
import com.crisisverse.savegame.repository.SaveGameVersionRepository;
import com.crisisverse.savegame.repository.SavedGameRepository;
import com.crisisverse.storage.PersistencePayloadService;
import com.crisisverse.storage.PersistencePayloadService.ProcessedPayload;
import com.crisisverse.storage.StorageProperties;
import com.crisisverse.storage.StorageQuotaService;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SaveGameService {
    private final SavedGameRepository savedGameRepository;
    private final SaveGameVersionRepository versionRepository;
    private final MissionSessionRepository sessionRepository;
    private final PersistencePayloadService payloadService;
    private final StorageQuotaService quotaService;
    private final StorageProperties storageProperties;

    public SaveGameService(
            SavedGameRepository savedGameRepository,
            SaveGameVersionRepository versionRepository,
            MissionSessionRepository sessionRepository,
            PersistencePayloadService payloadService,
            StorageQuotaService quotaService,
            StorageProperties storageProperties) {
        this.savedGameRepository = savedGameRepository;
        this.versionRepository = versionRepository;
        this.sessionRepository = sessionRepository;
        this.payloadService = payloadService;
        this.quotaService = quotaService;
        this.storageProperties = storageProperties;
    }

    public record CreateSaveRequest(
            @NotBlank @Size(min = 1, max = 100) String saveName,
            @NotNull SaveSlotType slotType,
            @NotBlank @Size(min = 1, max = 60) @Pattern(regexp = "^[a-zA-Z0-9_-]+$") String slotKey,
            String missionSessionId,
            @NotBlank @Size(max = 20) String engineVersion,
            @Min(2) @Max(3) int schemaVersion,
            String simulationChecksum,
            @NotBlank String payloadJson) {}

    public record UpdateSaveRequest(
            @Size(min = 1, max = 100) String saveName,
            String missionSessionId,
            @NotBlank @Size(max = 20) String engineVersion,
            @Min(2) @Max(3) int schemaVersion,
            String simulationChecksum,
            Integer expectedRevision,
            @NotBlank String payloadJson) {}

    public record RenameSaveRequest(@NotBlank @Size(min = 1, max = 100) String saveName) {}

    public record SaveMetadataView(
            String id,
            String saveName,
            SaveSlotType slotType,
            String slotKey,
            String missionId,
            String missionSessionId,
            long scenarioSeed,
            String difficulty,
            String gameMode,
            int simulationTick,
            String engineVersion,
            int schemaVersion,
            int currentRevision,
            long uncompressedSizeBytes,
            long compressedSizeBytes,
            String contentHash,
            String simulationChecksum,
            Instant createdAt,
            Instant updatedAt) {}

    public record SaveDetailView(
            SaveMetadataView metadata,
            String payloadJson) {}

    public record SaveVersionMetadataView(
            String id,
            String saveGameId,
            int revisionNumber,
            String saveName,
            int simulationTick,
            String engineVersion,
            int schemaVersion,
            long uncompressedSizeBytes,
            long compressedSizeBytes,
            String contentHash,
            Instant createdAt) {}

    public record SaveVersionDetailView(
            SaveVersionMetadataView metadata,
            String payloadJson) {}

    private record ExtractedSaveFields(
            String missionId,
            long scenarioSeed,
            String difficulty,
            String gameMode,
            int simulationTick) {}

    @Transactional
    public SaveMetadataView createSave(String userId, CreateSaveRequest req) {
        quotaService.lockPlayerQuota(userId);

        if (req.slotType() == SaveSlotType.AUTOSAVE) {
            return upsertAutosaveInternal(userId, req);
        }

        if (savedGameRepository.findByUserIdAndSlotKey(userId, req.slotKey()).isPresent()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "SAVE_SLOT_EXISTS",
                    "Save slot '" + req.slotKey() + "' already exists. Use PUT to update it.");
        }

        long manualCount = savedGameRepository.countByUserIdAndSlotType(userId, SaveSlotType.MANUAL);
        if (manualCount >= storageProperties.getMaxManualSaves()) {
            throw new ApiException(
                    HttpStatus.INSUFFICIENT_STORAGE,
                    "SAVE_SLOT_QUOTA_EXCEEDED",
                    "Maximum manual save slots (" + storageProperties.getMaxManualSaves() + ") reached.");
        }

        validateMissionSessionOwnership(userId, req.missionSessionId());
        ProcessedPayload processed = payloadService.validateAndCompress(
                req.payloadJson(), storageProperties.getMaxSavePayloadBytes());
        ExtractedSaveFields fields = extractAndValidateSavePayload(processed.parsedJson(), req.schemaVersion());
        quotaService.assertStorageAvailable(userId, processed.uncompressedSizeBytes());

        SavedGame entity = new SavedGame();
        entity.setId(UUID.randomUUID().toString());
        entity.setUserId(userId);
        entity.setMissionSessionId(req.missionSessionId());
        entity.setSaveName(req.saveName().trim());
        entity.setSlotType(SaveSlotType.MANUAL);
        entity.setSlotKey(req.slotKey().trim());
        entity.setMissionId(fields.missionId());
        entity.setScenarioSeed(fields.scenarioSeed());
        entity.setDifficulty(fields.difficulty());
        entity.setGameMode(fields.gameMode());
        entity.setSimulationTick(fields.simulationTick());
        entity.setEngineVersion(req.engineVersion().trim());
        entity.setSchemaVersion(req.schemaVersion());
        entity.setCurrentRevision(1);
        entity.setPayloadCompressed(processed.compressedBytes());
        entity.setUncompressedSizeBytes(processed.uncompressedSizeBytes());
        entity.setCompressedSizeBytes(processed.compressedSizeBytes());
        entity.setContentHash(processed.sha256Hash());
        entity.setSimulationChecksum(req.simulationChecksum());

        return toMetadataView(savedGameRepository.save(entity));
    }

    @Transactional
    public SaveMetadataView upsertAutosave(String userId, CreateSaveRequest req) {
        quotaService.lockPlayerQuota(userId);
        return upsertAutosaveInternal(userId, req);
    }

    private SaveMetadataView upsertAutosaveInternal(String userId, CreateSaveRequest req) {
        validateMissionSessionOwnership(userId, req.missionSessionId());
        ProcessedPayload processed = payloadService.validateAndCompress(
                req.payloadJson(), storageProperties.getMaxSavePayloadBytes());
        ExtractedSaveFields fields = extractAndValidateSavePayload(processed.parsedJson(), req.schemaVersion());

        var existingOpt = savedGameRepository.findByUserIdAndSlotKey(userId, "autosave");
        if (existingOpt.isEmpty()) {
            long autosaveCount = savedGameRepository.countByUserIdAndSlotType(userId, SaveSlotType.AUTOSAVE);
            if (autosaveCount >= storageProperties.getMaxAutosaves()) {
                throw new ApiException(
                        HttpStatus.INSUFFICIENT_STORAGE,
                        "AUTOSAVE_QUOTA_EXCEEDED",
                        "Maximum autosave slots (" + storageProperties.getMaxAutosaves() + ") reached.");
            }
            quotaService.assertStorageAvailable(userId, processed.uncompressedSizeBytes());

            SavedGame entity = new SavedGame();
            entity.setId(UUID.randomUUID().toString());
            entity.setUserId(userId);
            entity.setMissionSessionId(req.missionSessionId());
            entity.setSaveName(req.saveName().trim());
            entity.setSlotType(SaveSlotType.AUTOSAVE);
            entity.setSlotKey("autosave");
            entity.setMissionId(fields.missionId());
            entity.setScenarioSeed(fields.scenarioSeed());
            entity.setDifficulty(fields.difficulty());
            entity.setGameMode(fields.gameMode());
            entity.setSimulationTick(fields.simulationTick());
            entity.setEngineVersion(req.engineVersion().trim());
            entity.setSchemaVersion(req.schemaVersion());
            entity.setCurrentRevision(1);
            entity.setPayloadCompressed(processed.compressedBytes());
            entity.setUncompressedSizeBytes(processed.uncompressedSizeBytes());
            entity.setCompressedSizeBytes(processed.compressedSizeBytes());
            entity.setContentHash(processed.sha256Hash());
            entity.setSimulationChecksum(req.simulationChecksum());
            return toMetadataView(savedGameRepository.save(entity));
        }

        SavedGame existing = existingOpt.get();
        return applyUpdateWithRevisionHistory(
                userId,
                existing,
                req.saveName().trim(),
                req.missionSessionId(),
                req.engineVersion().trim(),
                req.schemaVersion(),
                req.simulationChecksum(),
                processed,
                fields);
    }

    @Transactional(readOnly = true)
    public Page<SaveMetadataView> listSaves(String userId, Pageable pageable) {
        return savedGameRepository.findByUserId(userId, pageable).map(this::toMetadataView);
    }

    @Transactional(readOnly = true)
    public SaveDetailView getSave(String userId, String saveId) {
        SavedGame save = findOwnedSave(userId, saveId);
        String json = payloadService.decompressAndVerify(
                save.getPayloadCompressed(), save.getContentHash(), storageProperties.getMaxSavePayloadBytes());
        return new SaveDetailView(toMetadataView(save), json);
    }

    @Transactional
    public SaveMetadataView updateSave(String userId, String saveId, Integer ifMatchRevision, UpdateSaveRequest req) {
        quotaService.lockPlayerQuota(userId);
        SavedGame save = savedGameRepository
                .findByIdForUpdate(saveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SAVE_NOT_FOUND", "Saved game not found."));
        assertOwnership(save.getUserId(), userId);

        Integer expected = ifMatchRevision != null ? ifMatchRevision : req.expectedRevision();
        if (expected != null && expected.intValue() != save.getCurrentRevision()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "REVISION_CONFLICT",
                    "Stale save revision. Expected revision " + save.getCurrentRevision()
                            + ", received " + expected + ", currentHash=" + save.getContentHash() + ".");
        }

        validateMissionSessionOwnership(userId, req.missionSessionId());
        ProcessedPayload processed = payloadService.validateAndCompress(
                req.payloadJson(), storageProperties.getMaxSavePayloadBytes());
        ExtractedSaveFields fields = extractAndValidateSavePayload(processed.parsedJson(), req.schemaVersion());

        String nextName = req.saveName() != null && !req.saveName().isBlank()
                ? req.saveName().trim()
                : save.getSaveName();

        return applyUpdateWithRevisionHistory(
                userId,
                save,
                nextName,
                req.missionSessionId(),
                req.engineVersion().trim(),
                req.schemaVersion(),
                req.simulationChecksum(),
                processed,
                fields);
    }

    @Transactional
    public SaveMetadataView renameSave(String userId, String saveId, RenameSaveRequest req) {
        SavedGame save = findOwnedSave(userId, saveId);
        save.setSaveName(req.saveName().trim());
        return toMetadataView(savedGameRepository.save(save));
    }

    @Transactional
    public void deleteSave(String userId, String saveId) {
        SavedGame save = findOwnedSave(userId, saveId);
        savedGameRepository.delete(save);
    }

    @Transactional(readOnly = true)
    public List<SaveVersionMetadataView> listVersions(String userId, String saveId) {
        findOwnedSave(userId, saveId);
        return versionRepository.findBySaveGameIdOrderByRevisionNumberDesc(saveId).stream()
                .map(this::toVersionMetadataView)
                .toList();
    }

    @Transactional(readOnly = true)
    public SaveVersionDetailView getVersion(String userId, String saveId, String versionId) {
        findOwnedSave(userId, saveId);
        SaveGameVersion version = versionRepository
                .findByIdAndSaveGameId(versionId, saveId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "SAVE_VERSION_NOT_FOUND", "Save version not found."));
        String json = payloadService.decompressAndVerify(
                version.getPayloadCompressed(), version.getContentHash(), storageProperties.getMaxSavePayloadBytes());
        return new SaveVersionDetailView(toVersionMetadataView(version), json);
    }

    @Transactional
    public SaveMetadataView restoreVersion(String userId, String saveId, String versionId) {
        quotaService.lockPlayerQuota(userId);
        SavedGame save = savedGameRepository
                .findByIdForUpdate(saveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SAVE_NOT_FOUND", "Saved game not found."));
        assertOwnership(save.getUserId(), userId);

        SaveGameVersion target = versionRepository
                .findByIdAndSaveGameId(versionId, saveId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "SAVE_VERSION_NOT_FOUND", "Save version not found."));

        String restoredJson = payloadService.decompressAndVerify(
                target.getPayloadCompressed(), target.getContentHash(), storageProperties.getMaxSavePayloadBytes());
        ProcessedPayload processed = payloadService.validateAndCompress(
                restoredJson, storageProperties.getMaxSavePayloadBytes());
        ExtractedSaveFields fields = extractAndValidateSavePayload(processed.parsedJson(), target.getSchemaVersion());

        return applyUpdateWithRevisionHistory(
                userId,
                save,
                target.getSaveName(),
                save.getMissionSessionId(),
                target.getEngineVersion(),
                target.getSchemaVersion(),
                save.getSimulationChecksum(),
                processed,
                fields);
    }

    private SaveMetadataView applyUpdateWithRevisionHistory(
            String userId,
            SavedGame save,
            String nextName,
            String missionSessionId,
            String engineVersion,
            int schemaVersion,
            String simulationChecksum,
            ProcessedPayload processed,
            ExtractedSaveFields fields) {
        quotaService.assertStorageAvailable(userId, processed.uncompressedSizeBytes());

        // Archive current state before overwriting
        SaveGameVersion archive = new SaveGameVersion();
        archive.setId(UUID.randomUUID().toString());
        archive.setSaveGameId(save.getId());
        archive.setUserId(userId);
        archive.setRevisionNumber(save.getCurrentRevision());
        archive.setSaveName(save.getSaveName());
        archive.setSimulationTick(save.getSimulationTick());
        archive.setEngineVersion(save.getEngineVersion());
        archive.setSchemaVersion(save.getSchemaVersion());
        archive.setPayloadCompressed(save.getPayloadCompressed());
        archive.setUncompressedSizeBytes(save.getUncompressedSizeBytes());
        archive.setCompressedSizeBytes(save.getCompressedSizeBytes());
        archive.setContentHash(save.getContentHash());
        versionRepository.save(archive);

        // Enforce maxRevisionsPerSave
        List<SaveGameVersion> allVersions = versionRepository.findBySaveGameIdOrderByRevisionNumberDesc(save.getId());
        int maxRevs = storageProperties.getMaxRevisionsPerSave();
        if (allVersions.size() > maxRevs) {
            for (int i = maxRevs; i < allVersions.size(); i++) {
                versionRepository.delete(allVersions.get(i));
            }
        }

        save.setSaveName(nextName);
        if (missionSessionId != null) {
            save.setMissionSessionId(missionSessionId);
        }
        save.setMissionId(fields.missionId());
        save.setScenarioSeed(fields.scenarioSeed());
        save.setDifficulty(fields.difficulty());
        save.setGameMode(fields.gameMode());
        save.setSimulationTick(fields.simulationTick());
        save.setEngineVersion(engineVersion);
        save.setSchemaVersion(schemaVersion);
        save.setCurrentRevision(save.getCurrentRevision() + 1);
        save.setPayloadCompressed(processed.compressedBytes());
        save.setUncompressedSizeBytes(processed.uncompressedSizeBytes());
        save.setCompressedSizeBytes(processed.compressedSizeBytes());
        save.setContentHash(processed.sha256Hash());
        save.setSimulationChecksum(simulationChecksum);

        return toMetadataView(savedGameRepository.save(save));
    }

    private SavedGame findOwnedSave(String userId, String saveId) {
        SavedGame save = savedGameRepository
                .findById(saveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SAVE_NOT_FOUND", "Saved game not found."));
        assertOwnership(save.getUserId(), userId);
        return save;
    }

    private void assertOwnership(String ownerId, String userId) {
        if (!ownerId.equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You do not own this saved game.");
        }
    }

    private void validateMissionSessionOwnership(String userId, String missionSessionId) {
        if (missionSessionId == null || missionSessionId.isBlank()) {
            return;
        }
        MissionSession session = sessionRepository
                .findById(missionSessionId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "MISSION_SESSION_NOT_FOUND", "Referenced mission session not found."));
        if (!session.getUserId().equals(userId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN, "FORBIDDEN", "Referenced mission session belongs to another player.");
        }
    }

    private ExtractedSaveFields extractAndValidateSavePayload(JsonNode root, int expectedSchemaVersion) {
        // Accept both VersionedSavePayload { version, savedAtIso, gameState } or direct GameState
        JsonNode gameState = root.has("gameState") && root.get("gameState").isObject()
                ? root.get("gameState")
                : root;

        if (root.has("version") && root.get("version").isInt()) {
            int payloadVer = root.get("version").asInt();
            if (payloadVer < 2 || payloadVer > 3 || payloadVer != expectedSchemaVersion) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "UNSUPPORTED_SAVE_SCHEMA",
                        "Unsupported or mismatched save schema version: " + payloadVer);
            }
        }

        if (!gameState.hasNonNull("scenarioId")
                || !gameState.hasNonNull("scenarioTitle")
                || !gameState.hasNonNull("phase")
                || !gameState.has("tickCount")
                || !gameState.get("tickCount").isInt()
                || !gameState.has("units")
                || !gameState.get("units").isArray()
                || !gameState.has("hazards")
                || !gameState.get("hazards").isArray()
                || !gameState.has("shelters")
                || !gameState.get("shelters").isArray()
                || !gameState.has("metrics")
                || !gameState.get("metrics").isObject()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SAVE_FORMAT",
                    "Save payload must match VersionedSavePayload / GameState schema.");
        }

        int tick = gameState.get("tickCount").asInt();
        if (tick < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SAVE_FORMAT", "tickCount must be non-negative.");
        }

        String missionId = gameState.get("scenarioId").asText();
        long seed = gameState.has("seed") && gameState.get("seed").isNumber()
                ? gameState.get("seed").asLong()
                : 0L;
        String difficulty = gameState.hasNonNull("difficulty") ? gameState.get("difficulty").asText() : "STANDARD";
        String gameMode = gameState.hasNonNull("gameMode") ? gameState.get("gameMode").asText() : "CAMPAIGN";

        return new ExtractedSaveFields(missionId, seed, difficulty, gameMode, tick);
    }

    private SaveMetadataView toMetadataView(SavedGame s) {
        return new SaveMetadataView(
                s.getId(),
                s.getSaveName(),
                s.getSlotType(),
                s.getSlotKey(),
                s.getMissionId(),
                s.getMissionSessionId(),
                s.getScenarioSeed(),
                s.getDifficulty(),
                s.getGameMode(),
                s.getSimulationTick(),
                s.getEngineVersion(),
                s.getSchemaVersion(),
                s.getCurrentRevision(),
                s.getUncompressedSizeBytes(),
                s.getCompressedSizeBytes(),
                s.getContentHash(),
                s.getSimulationChecksum(),
                s.getCreatedAt(),
                s.getUpdatedAt());
    }

    private SaveVersionMetadataView toVersionMetadataView(SaveGameVersion v) {
        return new SaveVersionMetadataView(
                v.getId(),
                v.getSaveGameId(),
                v.getRevisionNumber(),
                v.getSaveName(),
                v.getSimulationTick(),
                v.getEngineVersion(),
                v.getSchemaVersion(),
                v.getUncompressedSizeBytes(),
                v.getCompressedSizeBytes(),
                v.getContentHash(),
                v.getCreatedAt());
    }
}
