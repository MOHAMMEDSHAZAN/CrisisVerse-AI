package com.crisisverse.replay.service;

import com.crisisverse.common.ApiException;
import com.crisisverse.mission.entity.MissionSession;
import com.crisisverse.mission.repository.MissionSessionRepository;
import com.crisisverse.replay.entity.ReplayCheckpoint;
import com.crisisverse.replay.entity.ReplayRecording;
import com.crisisverse.replay.repository.ReplayCheckpointRepository;
import com.crisisverse.replay.repository.ReplayRecordingRepository;
import com.crisisverse.storage.PersistencePayloadService;
import com.crisisverse.storage.PersistencePayloadService.ProcessedPayload;
import com.crisisverse.storage.StorageProperties;
import com.crisisverse.storage.StorageQuotaService;
import com.crisisverse.timeline.repository.AlternateTimelineRepository;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReplayService {
    private static final int SUPPORTED_REPLAY_SCHEMA_VERSION = 1;

    private final ReplayRecordingRepository replayRepository;
    private final ReplayCheckpointRepository checkpointRepository;
    private final AlternateTimelineRepository timelineRepository;
    private final MissionSessionRepository sessionRepository;
    private final PersistencePayloadService payloadService;
    private final StorageQuotaService quotaService;
    private final StorageProperties storageProperties;

    public ReplayService(
            ReplayRecordingRepository replayRepository,
            ReplayCheckpointRepository checkpointRepository,
            AlternateTimelineRepository timelineRepository,
            MissionSessionRepository sessionRepository,
            PersistencePayloadService payloadService,
            StorageQuotaService quotaService,
            StorageProperties storageProperties) {
        this.replayRepository = replayRepository;
        this.checkpointRepository = checkpointRepository;
        this.timelineRepository = timelineRepository;
        this.sessionRepository = sessionRepository;
        this.payloadService = payloadService;
        this.quotaService = quotaService;
        this.storageProperties = storageProperties;
    }

    public record UploadReplayRequest(
            @Size(min = 1, max = 120) String title,
            String missionSessionId,
            @NotBlank String payloadJson) {}

    public record RenameReplayRequest(@NotBlank @Size(min = 1, max = 120) String title) {}

    public record ReplayMetadataView(
            String id,
            String title,
            String missionId,
            String missionSessionId,
            long scenarioSeed,
            String engineVersion,
            int schemaVersion,
            int totalTicks,
            double durationSeconds,
            int commandCount,
            int checkpointCount,
            String reportedOutcomeJson,
            String verificationStatus,
            long uncompressedSizeBytes,
            long compressedSizeBytes,
            String contentHash,
            Instant createdAt,
            Instant updatedAt) {}

    public record ReplayDetailView(
            ReplayMetadataView metadata,
            String payloadJson) {}

    public record CheckpointMetadataView(
            String id,
            String replayId,
            String clientCheckpointId,
            String label,
            int simulationTick,
            double timestampSec,
            long prngState,
            String simulationChecksum,
            int commandLogLength,
            String checkpointType,
            int schemaVersion,
            long uncompressedSizeBytes,
            long compressedSizeBytes,
            String contentHash,
            Instant createdAt) {}

    public record CheckpointDetailView(
            CheckpointMetadataView metadata,
            String snapshotJson) {}

    @Transactional
    public ReplayMetadataView uploadReplay(String userId, UploadReplayRequest req) {
        quotaService.lockPlayerQuota(userId);

        if (replayRepository.countByUserId(userId) >= storageProperties.getMaxReplays()) {
            throw new ApiException(
                    HttpStatus.INSUFFICIENT_STORAGE,
                    "REPLAY_QUOTA_EXCEEDED",
                    "Maximum replay recordings (" + storageProperties.getMaxReplays() + ") reached.");
        }

        if (req.missionSessionId() != null && !req.missionSessionId().isBlank()) {
            MissionSession session = sessionRepository
                    .findById(req.missionSessionId())
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.NOT_FOUND, "MISSION_SESSION_NOT_FOUND", "Referenced mission session not found."));
            if (!session.getUserId().equals(userId)) {
                throw new ApiException(
                        HttpStatus.FORBIDDEN, "FORBIDDEN", "Referenced mission session belongs to another player.");
            }
        }

        ProcessedPayload processedReplay = payloadService.validateAndCompress(
                req.payloadJson(), storageProperties.getMaxReplayPayloadBytes());
        JsonNode root = processedReplay.parsedJson();

        int version = requireInt(root, "version", 1, Integer.MAX_VALUE);
        if (version != SUPPORTED_REPLAY_SCHEMA_VERSION) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "UNSUPPORTED_REPLAY_VERSION",
                    "Unsupported replay schema version: " + version);
        }

        String missionId = requireNonBlankText(root, "missionId");
        String missionTitle = requireNonBlankText(root, "missionTitle");
        String engineVersion = requireNonBlankText(root, "engineVersion");
        long seed = requireLong(root, "seed");

        if (!root.has("initialSnapshot") || !root.get("initialSnapshot").isObject()
                || !root.has("commands") || !root.get("commands").isArray()
                || !root.has("checkpoints") || !root.get("checkpoints").isArray()
                || !root.has("finalMetrics") || !root.get("finalMetrics").isObject()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_REPLAY_FORMAT",
                    "Replay must include initialSnapshot, commands, checkpoints, and finalMetrics.");
        }

        JsonNode commandsNode = root.get("commands");
        JsonNode checkpointsNode = root.get("checkpoints");
        int maxCheckpoints = storageProperties.getMaxCheckpointsPerReplay();
        if (checkpointsNode.size() > maxCheckpoints) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CHECKPOINT_LIMIT_EXCEEDED",
                    "Replay exceeds maximum allowed checkpoints (" + maxCheckpoints + ").");
        }

        String replayId = UUID.randomUUID().toString();
        List<ReplayCheckpoint> checkpointEntities = new ArrayList<>();
        Set<String> seenClientIds = new HashSet<>();
        long totalAdditionalBytes = processedReplay.uncompressedSizeBytes();
        int maxTick = 0;
        double maxSec = 0.0;

        for (int i = 0; i < checkpointsNode.size(); i++) {
            JsonNode cp = checkpointsNode.get(i);
            ReplayCheckpoint entity = buildCheckpointEntity(userId, replayId, cp, version, seenClientIds);
            checkpointEntities.add(entity);
            totalAdditionalBytes += entity.getUncompressedSizeBytes();
            if (entity.getSimulationTick() > maxTick) maxTick = entity.getSimulationTick();
            if (entity.getTimestampSec() > maxSec) maxSec = entity.getTimestampSec();
        }

        // Also check finalMetrics.elapsedSeconds if present
        JsonNode finalMetrics = root.get("finalMetrics");
        if (finalMetrics.has("elapsedSeconds") && finalMetrics.get("elapsedSeconds").isNumber()) {
            double elapsed = finalMetrics.get("elapsedSeconds").asDouble();
            if (elapsed >= 0 && elapsed > maxSec) {
                maxSec = elapsed;
            }
        }
        for (JsonNode cmd : commandsNode) {
            if (cmd.has("tick") && cmd.get("tick").isInt()) {
                int t = cmd.get("tick").asInt();
                if (t > maxTick) maxTick = t;
            }
        }

        quotaService.assertStorageAvailable(userId, totalAdditionalBytes);

        String outcomeJson = payloadService.serializeCompact(finalMetrics);
        if (outcomeJson.length() > 1950) {
            outcomeJson = outcomeJson.substring(0, 1950);
        }

        String effectiveTitle = (req.title() != null && !req.title().isBlank())
                ? req.title().trim()
                : missionTitle + " Replay";
        if (effectiveTitle.length() > 120) {
            effectiveTitle = effectiveTitle.substring(0, 120);
        }

        ReplayRecording recording = new ReplayRecording();
        recording.setId(replayId);
        recording.setUserId(userId);
        recording.setMissionSessionId(req.missionSessionId());
        recording.setTitle(effectiveTitle);
        recording.setMissionId(missionId);
        recording.setScenarioSeed(seed);
        recording.setEngineVersion(engineVersion);
        recording.setSchemaVersion(version);
        recording.setTotalTicks(maxTick);
        recording.setDurationSeconds(maxSec);
        recording.setCommandCount(commandsNode.size());
        recording.setCheckpointCount(checkpointEntities.size());
        recording.setReportedOutcomeJson(outcomeJson);
        recording.setVerificationStatus("UNVERIFIED");
        recording.setPayloadCompressed(processedReplay.compressedBytes());
        recording.setUncompressedSizeBytes(processedReplay.uncompressedSizeBytes());
        recording.setCompressedSizeBytes(processedReplay.compressedSizeBytes());
        recording.setContentHash(processedReplay.sha256Hash());

        ReplayRecording saved = replayRepository.save(recording);
        if (!checkpointEntities.isEmpty()) {
            checkpointRepository.saveAll(checkpointEntities);
        }

        return toMetadataView(saved);
    }

    @Transactional(readOnly = true)
    public Page<ReplayMetadataView> listReplays(String userId, Pageable pageable) {
        return replayRepository.findByUserId(userId, pageable).map(this::toMetadataView);
    }

    @Transactional(readOnly = true)
    public ReplayDetailView getReplay(String userId, String replayId) {
        ReplayRecording rec = findOwnedReplay(userId, replayId);
        String json = payloadService.decompressAndVerify(
                rec.getPayloadCompressed(), rec.getContentHash(), storageProperties.getMaxReplayPayloadBytes());
        return new ReplayDetailView(toMetadataView(rec), json);
    }

    @Transactional
    public ReplayMetadataView renameReplay(String userId, String replayId, RenameReplayRequest req) {
        ReplayRecording rec = findOwnedReplay(userId, replayId);
        rec.setTitle(req.title().trim());
        return toMetadataView(replayRepository.save(rec));
    }

    @Transactional
    public void deleteReplay(String userId, String replayId) {
        ReplayRecording rec = findOwnedReplay(userId, replayId);
        if (timelineRepository.existsByParentReplayId(replayId)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "DEPENDENT_TIMELINES_EXIST",
                    "Cannot delete replay while alternate timelines depend on it.");
        }
        checkpointRepository.deleteByReplayId(replayId);
        replayRepository.delete(rec);
    }

    @Transactional(readOnly = true)
    public List<CheckpointMetadataView> listCheckpoints(String userId, String replayId) {
        findOwnedReplay(userId, replayId);
        return checkpointRepository.findByReplayIdOrderBySimulationTickAsc(replayId).stream()
                .map(this::toCheckpointMetadataView)
                .toList();
    }

    @Transactional(readOnly = true)
    public CheckpointDetailView getCheckpoint(String userId, String replayId, String checkpointId) {
        findOwnedReplay(userId, replayId);
        ReplayCheckpoint cp = checkpointRepository
                .findByIdAndReplayId(checkpointId, replayId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "CHECKPOINT_NOT_FOUND", "Replay checkpoint not found."));
        String json = payloadService.decompressAndVerify(
                cp.getPayloadCompressed(), cp.getContentHash(), storageProperties.getMaxReplayPayloadBytes());
        return new CheckpointDetailView(toCheckpointMetadataView(cp), json);
    }

    public ReplayRecording findOwnedReplay(String userId, String replayId) {
        ReplayRecording rec = replayRepository
                .findById(replayId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "REPLAY_NOT_FOUND", "Replay recording not found."));
        if (!rec.getUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You do not own this replay recording.");
        }
        return rec;
    }

    private ReplayCheckpoint buildCheckpointEntity(
            String userId, String replayId, JsonNode cp, int schemaVersion, Set<String> seenClientIds) {
        if (cp == null || !cp.isObject()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CHECKPOINT", "Checkpoint must be an object.");
        }
        String clientId = requireNonBlankText(cp, "id");
        if (!seenClientIds.add(clientId)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "DUPLICATE_CHECKPOINT_ID", "Duplicate checkpoint id: " + clientId);
        }
        String label = requireNonBlankText(cp, "label");
        int tick = requireInt(cp, "tick", 0, Integer.MAX_VALUE);
        double timestampSec = requireNonNegativeDouble(cp, "timestampSec");
        long prngState = requireLong(cp, "prngState");
        String checksum = requireNonBlankText(cp, "checksum");
        int cmdLogLength = requireInt(cp, "commandLogLength", 0, Integer.MAX_VALUE);
        if (!cp.has("state") || !cp.get("state").isObject()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_CHECKPOINT", "Checkpoint must include state object.");
        }
        boolean isManual = cp.has("isManual") && cp.get("isManual").asBoolean(false);
        String cpType = tick == 0 ? "INITIAL" : (isManual ? "MANUAL" : "PERIODIC");

        String cpJson = payloadService.serializeCompact(cp);
        ProcessedPayload processedCp = payloadService.validateAndCompress(
                cpJson, storageProperties.getMaxReplayPayloadBytes());

        ReplayCheckpoint entity = new ReplayCheckpoint();
        entity.setId(UUID.randomUUID().toString());
        entity.setReplayId(replayId);
        entity.setUserId(userId);
        entity.setClientCheckpointId(clientId.length() > 64 ? clientId.substring(0, 64) : clientId);
        entity.setLabel(label.length() > 120 ? label.substring(0, 120) : label);
        entity.setSimulationTick(tick);
        entity.setTimestampSec(timestampSec);
        entity.setPrngState(prngState);
        entity.setSimulationChecksum(checksum.length() > 32 ? checksum.substring(0, 32) : checksum);
        entity.setCommandLogLength(cmdLogLength);
        entity.setCheckpointType(cpType);
        entity.setSchemaVersion(schemaVersion);
        entity.setPayloadCompressed(processedCp.compressedBytes());
        entity.setUncompressedSizeBytes(processedCp.uncompressedSizeBytes());
        entity.setCompressedSizeBytes(processedCp.compressedSizeBytes());
        entity.setContentHash(processedCp.sha256Hash());
        return entity;
    }

    private String requireNonBlankText(JsonNode node, String field) {
        if (!node.hasNonNull(field) || !node.get(field).isTextual() || node.get(field).asText().isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_REPLAY_FORMAT", "Missing or blank field: " + field);
        }
        return node.get(field).asText().trim();
    }

    private int requireInt(JsonNode node, String field, int min, int max) {
        if (!node.has(field) || !node.get(field).isInt()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_REPLAY_FORMAT", "Missing or non-integer field: " + field);
        }
        int val = node.get(field).asInt();
        if (val < min || val > max) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_REPLAY_FORMAT", "Field out of range: " + field);
        }
        return val;
    }

    private long requireLong(JsonNode node, String field) {
        if (!node.has(field) || !node.get(field).isNumber()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_REPLAY_FORMAT", "Missing or non-numeric field: " + field);
        }
        return node.get(field).asLong();
    }

    private double requireNonNegativeDouble(JsonNode node, String field) {
        if (!node.has(field) || !node.get(field).isNumber()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_REPLAY_FORMAT", "Missing or non-numeric field: " + field);
        }
        double v = node.get(field).asDouble();
        if (Double.isNaN(v) || Double.isInfinite(v) || v < 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_REPLAY_FORMAT", "Field must be finite and >= 0: " + field);
        }
        return v;
    }

    private ReplayMetadataView toMetadataView(ReplayRecording r) {
        return new ReplayMetadataView(
                r.getId(),
                r.getTitle(),
                r.getMissionId(),
                r.getMissionSessionId(),
                r.getScenarioSeed(),
                r.getEngineVersion(),
                r.getSchemaVersion(),
                r.getTotalTicks(),
                r.getDurationSeconds(),
                r.getCommandCount(),
                r.getCheckpointCount(),
                r.getReportedOutcomeJson(),
                r.getVerificationStatus(),
                r.getUncompressedSizeBytes(),
                r.getCompressedSizeBytes(),
                r.getContentHash(),
                r.getCreatedAt(),
                r.getUpdatedAt());
    }

    private CheckpointMetadataView toCheckpointMetadataView(ReplayCheckpoint c) {
        return new CheckpointMetadataView(
                c.getId(),
                c.getReplayId(),
                c.getClientCheckpointId(),
                c.getLabel(),
                c.getSimulationTick(),
                c.getTimestampSec(),
                c.getPrngState(),
                c.getSimulationChecksum(),
                c.getCommandLogLength(),
                c.getCheckpointType(),
                c.getSchemaVersion(),
                c.getUncompressedSizeBytes(),
                c.getCompressedSizeBytes(),
                c.getContentHash(),
                c.getCreatedAt());
    }
}
