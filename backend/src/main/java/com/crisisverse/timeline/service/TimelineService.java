package com.crisisverse.timeline.service;

import com.crisisverse.common.ApiException;
import com.crisisverse.replay.entity.ReplayCheckpoint;
import com.crisisverse.replay.entity.ReplayRecording;
import com.crisisverse.replay.repository.ReplayCheckpointRepository;
import com.crisisverse.replay.service.ReplayService;
import com.crisisverse.storage.PersistencePayloadService;
import com.crisisverse.storage.PersistencePayloadService.ProcessedPayload;
import com.crisisverse.storage.StorageProperties;
import com.crisisverse.storage.StorageQuotaService;
import com.crisisverse.timeline.entity.AlternateTimeline;
import com.crisisverse.timeline.repository.AlternateTimelineRepository;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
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
public class TimelineService {
    private static final int SUPPORTED_TIMELINE_SCHEMA_VERSION = 1;

    private final AlternateTimelineRepository timelineRepository;
    private final ReplayService replayService;
    private final ReplayCheckpointRepository checkpointRepository;
    private final PersistencePayloadService payloadService;
    private final StorageQuotaService quotaService;
    private final StorageProperties storageProperties;

    public TimelineService(
            AlternateTimelineRepository timelineRepository,
            ReplayService replayService,
            ReplayCheckpointRepository checkpointRepository,
            PersistencePayloadService payloadService,
            StorageQuotaService quotaService,
            StorageProperties storageProperties) {
        this.timelineRepository = timelineRepository;
        this.replayService = replayService;
        this.checkpointRepository = checkpointRepository;
        this.payloadService = payloadService;
        this.quotaService = quotaService;
        this.storageProperties = storageProperties;
    }

    public record CreateTimelineRequest(
            @NotBlank @Size(min = 1, max = 120) String timelineName,
            @NotBlank String parentReplayId,
            @NotBlank String parentCheckpointId,
            String parentTimelineId,
            @Min(1) int schemaVersion,
            @NotBlank @Size(max = 20) String engineVersion,
            String reportedOriginalOutcomeJson,
            String reportedAlternateOutcomeJson,
            String comparisonMetricsJson,
            @NotBlank String payloadJson) {}

    public record RenameTimelineRequest(@NotBlank @Size(min = 1, max = 120) String timelineName) {}

    public record TimelineMetadataView(
            String id,
            String timelineName,
            String parentReplayId,
            String parentCheckpointId,
            String parentTimelineId,
            int branchTick,
            long scenarioSeed,
            String engineVersion,
            int schemaVersion,
            String verificationStatus,
            String reportedOriginalOutcomeJson,
            String reportedAlternateOutcomeJson,
            String comparisonMetricsJson,
            long uncompressedSizeBytes,
            long compressedSizeBytes,
            String contentHash,
            Instant createdAt,
            Instant updatedAt) {}

    public record TimelineDetailView(
            TimelineMetadataView metadata,
            String payloadJson) {}

    @Transactional
    public TimelineMetadataView createTimeline(String userId, CreateTimelineRequest req) {
        quotaService.lockPlayerQuota(userId);

        if (timelineRepository.countByUserId(userId) >= storageProperties.getMaxTimelines()) {
            throw new ApiException(
                    HttpStatus.INSUFFICIENT_STORAGE,
                    "TIMELINE_QUOTA_EXCEEDED",
                    "Maximum alternate timelines (" + storageProperties.getMaxTimelines() + ") reached.");
        }

        if (req.schemaVersion() != SUPPORTED_TIMELINE_SCHEMA_VERSION) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "UNSUPPORTED_TIMELINE_VERSION",
                    "Unsupported timeline schema version: " + req.schemaVersion());
        }

        ReplayRecording parentReplay = replayService.findOwnedReplay(userId, req.parentReplayId());
        ReplayCheckpoint parentCheckpoint = checkpointRepository
                .findByIdAndReplayId(req.parentCheckpointId(), parentReplay.getId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_PARENT_CHECKPOINT",
                        "Parent checkpoint does not exist in the specified parent replay."));

        String timelineId = UUID.randomUUID().toString();
        String parentTimelineId = null;
        if (req.parentTimelineId() != null && !req.parentTimelineId().isBlank()) {
            parentTimelineId = req.parentTimelineId().trim();
            if (parentTimelineId.equals(timelineId)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST, "CYCLIC_TIMELINE", "Timeline cannot reference itself.");
            }
            validateParentTimelineChain(userId, parentReplay.getId(), parentTimelineId, timelineId);
        }

        ProcessedPayload processed = payloadService.validateAndCompress(
                req.payloadJson(), storageProperties.getMaxTimelinePayloadBytes());
        JsonNode root = processed.parsedJson();
        if (!root.has("commands") || !root.get("commands").isArray()
                || !root.has("checkpoints") || !root.get("checkpoints").isArray()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_TIMELINE_FORMAT",
                    "Timeline payload must contain commands and checkpoints arrays.");
        }

        int branchTick = root.has("branchTick") && root.get("branchTick").isInt()
                ? root.get("branchTick").asInt()
                : parentCheckpoint.getSimulationTick();
        if (branchTick < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIMELINE_FORMAT", "branchTick must be >= 0.");
        }

        long seed = root.has("seed") && root.get("seed").isNumber()
                ? root.get("seed").asLong()
                : parentReplay.getScenarioSeed();

        quotaService.assertStorageAvailable(userId, processed.uncompressedSizeBytes());

        AlternateTimeline entity = new AlternateTimeline();
        entity.setId(timelineId);
        entity.setUserId(userId);
        entity.setParentReplayId(parentReplay.getId());
        entity.setParentCheckpointId(parentCheckpoint.getId());
        entity.setParentTimelineId(parentTimelineId);
        entity.setTimelineName(req.timelineName().trim());
        entity.setBranchTick(branchTick);
        entity.setScenarioSeed(seed);
        entity.setEngineVersion(req.engineVersion().trim());
        entity.setSchemaVersion(req.schemaVersion());
        entity.setVerificationStatus("UNVERIFIED");
        entity.setReportedOriginalOutcomeJson(normalizeOutcomeJson(req.reportedOriginalOutcomeJson()));
        entity.setReportedAlternateOutcomeJson(normalizeOutcomeJson(req.reportedAlternateOutcomeJson()));
        entity.setComparisonMetricsJson(normalizeOutcomeJson(req.comparisonMetricsJson()));
        entity.setPayloadCompressed(processed.compressedBytes());
        entity.setUncompressedSizeBytes(processed.uncompressedSizeBytes());
        entity.setCompressedSizeBytes(processed.compressedSizeBytes());
        entity.setContentHash(processed.sha256Hash());

        return toMetadataView(timelineRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public Page<TimelineMetadataView> listTimelines(String userId, Pageable pageable) {
        return timelineRepository.findByUserId(userId, pageable).map(this::toMetadataView);
    }

    @Transactional(readOnly = true)
    public List<TimelineMetadataView> listTimelinesForReplay(String userId, String replayId) {
        replayService.findOwnedReplay(userId, replayId);
        return timelineRepository.findByParentReplayIdAndUserIdOrderByCreatedAtDesc(replayId, userId).stream()
                .map(this::toMetadataView)
                .toList();
    }

    @Transactional(readOnly = true)
    public TimelineDetailView getTimeline(String userId, String timelineId) {
        AlternateTimeline t = findOwnedTimeline(userId, timelineId);
        String json = payloadService.decompressAndVerify(
                t.getPayloadCompressed(), t.getContentHash(), storageProperties.getMaxTimelinePayloadBytes());
        return new TimelineDetailView(toMetadataView(t), json);
    }

    @Transactional
    public TimelineMetadataView renameTimeline(String userId, String timelineId, RenameTimelineRequest req) {
        AlternateTimeline t = findOwnedTimeline(userId, timelineId);
        t.setTimelineName(req.timelineName().trim());
        return toMetadataView(timelineRepository.save(t));
    }

    @Transactional
    public void deleteTimeline(String userId, String timelineId) {
        AlternateTimeline t = findOwnedTimeline(userId, timelineId);
        if (timelineRepository.existsByParentTimelineId(timelineId)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "DEPENDENT_TIMELINES_EXIST",
                    "Cannot delete timeline while child alternate timelines depend on it.");
        }
        timelineRepository.delete(t);
    }

    private AlternateTimeline findOwnedTimeline(String userId, String timelineId) {
        AlternateTimeline t = timelineRepository
                .findById(timelineId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "TIMELINE_NOT_FOUND", "Alternate timeline not found."));
        if (!t.getUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You do not own this alternate timeline.");
        }
        return t;
    }

    private void validateParentTimelineChain(
            String userId, String expectedReplayId, String startParentId, String newTimelineId) {
        Set<String> visited = new HashSet<>();
        visited.add(newTimelineId);
        String currentId = startParentId;
        int depth = 0;

        while (currentId != null) {
            if (!visited.add(currentId) || depth++ > 64) {
                throw new ApiException(
                        HttpStatus.CONFLICT, "CYCLIC_TIMELINE", "Cyclic parent timeline relationship detected.");
            }
            AlternateTimeline parent = timelineRepository
                    .findById(currentId)
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.NOT_FOUND, "PARENT_TIMELINE_NOT_FOUND", "Parent timeline not found."));
            if (!parent.getUserId().equals(userId)) {
                throw new ApiException(
                        HttpStatus.FORBIDDEN, "FORBIDDEN", "Parent timeline belongs to another player.");
            }
            if (!parent.getParentReplayId().equals(expectedReplayId)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_PARENT_TIMELINE",
                        "Parent timeline belongs to a different replay recording.");
            }
            currentId = parent.getParentTimelineId();
        }
    }

    private String normalizeOutcomeJson(String raw) {
        if (raw == null || raw.isBlank()) {
            return "{}";
        }
        JsonNode node = payloadService.parseStrict(raw);
        String compact = payloadService.serializeCompact(node);
        if (compact.length() > 1950) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "OUTCOME_SUMMARY_TOO_LARGE", "Outcome summary JSON exceeds 1950 chars.");
        }
        return compact;
    }

    private TimelineMetadataView toMetadataView(AlternateTimeline t) {
        return new TimelineMetadataView(
                t.getId(),
                t.getTimelineName(),
                t.getParentReplayId(),
                t.getParentCheckpointId(),
                t.getParentTimelineId(),
                t.getBranchTick(),
                t.getScenarioSeed(),
                t.getEngineVersion(),
                t.getSchemaVersion(),
                t.getVerificationStatus(),
                t.getReportedOriginalOutcomeJson(),
                t.getReportedAlternateOutcomeJson(),
                t.getComparisonMetricsJson(),
                t.getUncompressedSizeBytes(),
                t.getCompressedSizeBytes(),
                t.getContentHash(),
                t.getCreatedAt(),
                t.getUpdatedAt());
    }
}
