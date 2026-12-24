package com.crisisverse.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class StorageProperties {
    private final int maxManualSaves;
    private final int maxAutosaves;
    private final int maxRevisionsPerSave;
    private final int maxReplays;
    private final int maxTimelines;
    private final int maxCheckpointsPerReplay;
    private final long maxSavePayloadBytes;
    private final long maxReplayPayloadBytes;
    private final long maxTimelinePayloadBytes;
    private final long maxTotalPlayerStorageBytes;
    private final int maxJsonDepth;

    public StorageProperties(
            @Value("${crisisverse.storage.max-manual-saves:10}") int maxManualSaves,
            @Value("${crisisverse.storage.max-autosaves:1}") int maxAutosaves,
            @Value("${crisisverse.storage.max-revisions-per-save:5}") int maxRevisionsPerSave,
            @Value("${crisisverse.storage.max-replays:30}") int maxReplays,
            @Value("${crisisverse.storage.max-timelines:30}") int maxTimelines,
            @Value("${crisisverse.storage.max-checkpoints-per-replay:60}") int maxCheckpointsPerReplay,
            @Value("${crisisverse.storage.max-save-payload-bytes:2097152}") long maxSavePayloadBytes,
            @Value("${crisisverse.storage.max-replay-payload-bytes:2097152}") long maxReplayPayloadBytes,
            @Value("${crisisverse.storage.max-timeline-payload-bytes:2097152}") long maxTimelinePayloadBytes,
            @Value("${crisisverse.storage.max-total-player-storage-bytes:52428800}") long maxTotalPlayerStorageBytes,
            @Value("${crisisverse.storage.max-json-depth:64}") int maxJsonDepth) {
        this.maxManualSaves = maxManualSaves;
        this.maxAutosaves = maxAutosaves;
        this.maxRevisionsPerSave = maxRevisionsPerSave;
        this.maxReplays = maxReplays;
        this.maxTimelines = maxTimelines;
        this.maxCheckpointsPerReplay = maxCheckpointsPerReplay;
        this.maxSavePayloadBytes = maxSavePayloadBytes;
        this.maxReplayPayloadBytes = maxReplayPayloadBytes;
        this.maxTimelinePayloadBytes = maxTimelinePayloadBytes;
        this.maxTotalPlayerStorageBytes = maxTotalPlayerStorageBytes;
        this.maxJsonDepth = maxJsonDepth;
    }

    public int getMaxManualSaves() {
        return maxManualSaves;
    }

    public int getMaxAutosaves() {
        return maxAutosaves;
    }

    public int getMaxRevisionsPerSave() {
        return maxRevisionsPerSave;
    }

    public int getMaxReplays() {
        return maxReplays;
    }

    public int getMaxTimelines() {
        return maxTimelines;
    }

    public int getMaxCheckpointsPerReplay() {
        return maxCheckpointsPerReplay;
    }

    public long getMaxSavePayloadBytes() {
        return maxSavePayloadBytes;
    }

    public long getMaxReplayPayloadBytes() {
        return maxReplayPayloadBytes;
    }

    public long getMaxTimelinePayloadBytes() {
        return maxTimelinePayloadBytes;
    }

    public long getMaxTotalPlayerStorageBytes() {
        return maxTotalPlayerStorageBytes;
    }

    public int getMaxJsonDepth() {
        return maxJsonDepth;
    }
}
