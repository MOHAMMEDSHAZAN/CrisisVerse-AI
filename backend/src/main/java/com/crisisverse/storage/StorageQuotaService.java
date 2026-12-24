package com.crisisverse.storage;

import com.crisisverse.common.ApiException;
import com.crisisverse.player.repository.PlayerProfileRepository;
import com.crisisverse.replay.repository.ReplayCheckpointRepository;
import com.crisisverse.replay.repository.ReplayRecordingRepository;
import com.crisisverse.savegame.entity.SaveSlotType;
import com.crisisverse.savegame.repository.SaveGameVersionRepository;
import com.crisisverse.savegame.repository.SavedGameRepository;
import com.crisisverse.timeline.repository.AlternateTimelineRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StorageQuotaService {
    private final PlayerProfileRepository profileRepository;
    private final SavedGameRepository savedGameRepository;
    private final SaveGameVersionRepository saveVersionRepository;
    private final ReplayRecordingRepository replayRepository;
    private final ReplayCheckpointRepository checkpointRepository;
    private final AlternateTimelineRepository timelineRepository;
    private final StorageProperties props;

    public StorageQuotaService(
            PlayerProfileRepository profileRepository,
            SavedGameRepository savedGameRepository,
            SaveGameVersionRepository saveVersionRepository,
            ReplayRecordingRepository replayRepository,
            ReplayCheckpointRepository checkpointRepository,
            AlternateTimelineRepository timelineRepository,
            StorageProperties props) {
        this.profileRepository = profileRepository;
        this.savedGameRepository = savedGameRepository;
        this.saveVersionRepository = saveVersionRepository;
        this.replayRepository = replayRepository;
        this.checkpointRepository = checkpointRepository;
        this.timelineRepository = timelineRepository;
        this.props = props;
    }

    public record StorageLimitsView(
            int maxManualSaves,
            int maxAutosaves,
            int maxRevisionsPerSave,
            int maxReplays,
            int maxTimelines,
            int maxCheckpointsPerReplay,
            long maxSavePayloadBytes,
            long maxReplayPayloadBytes,
            long maxTimelinePayloadBytes,
            long maxTotalPlayerStorageBytes) {}

    public record StorageUsageView(
            long usedBytes,
            long remainingBytes,
            long limitBytes,
            long savedGamesBytes,
            long saveVersionsBytes,
            long replaysBytes,
            long checkpointsBytes,
            long timelinesBytes,
            long manualSavesCount,
            long autosavesCount,
            long replaysCount,
            long timelinesCount,
            StorageLimitsView limits) {}

    public void lockPlayerQuota(String userId) {
        profileRepository
                .findByUserIdForUpdate(userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "PLAYER_PROFILE_NOT_FOUND", "Authenticated player profile not found."));
    }

    @Transactional(readOnly = true)
    public StorageUsageView getUsage(String userId) {
        long savesBytes = savedGameRepository.sumUncompressedBytesByUserId(userId);
        long versionsBytes = saveVersionRepository.sumUncompressedBytesByUserId(userId);
        long replaysBytes = replayRepository.sumUncompressedBytesByUserId(userId);
        long checkpointsBytes = checkpointRepository.sumUncompressedBytesByUserId(userId);
        long timelinesBytes = timelineRepository.sumUncompressedBytesByUserId(userId);

        long used = savesBytes + versionsBytes + replaysBytes + checkpointsBytes + timelinesBytes;
        long limit = props.getMaxTotalPlayerStorageBytes();
        long remaining = Math.max(0L, limit - used);

        return new StorageUsageView(
                used,
                remaining,
                limit,
                savesBytes,
                versionsBytes,
                replaysBytes,
                checkpointsBytes,
                timelinesBytes,
                savedGameRepository.countByUserIdAndSlotType(userId, SaveSlotType.MANUAL),
                savedGameRepository.countByUserIdAndSlotType(userId, SaveSlotType.AUTOSAVE),
                replayRepository.countByUserId(userId),
                timelineRepository.countByUserId(userId),
                new StorageLimitsView(
                        props.getMaxManualSaves(),
                        props.getMaxAutosaves(),
                        props.getMaxRevisionsPerSave(),
                        props.getMaxReplays(),
                        props.getMaxTimelines(),
                        props.getMaxCheckpointsPerReplay(),
                        props.getMaxSavePayloadBytes(),
                        props.getMaxReplayPayloadBytes(),
                        props.getMaxTimelinePayloadBytes(),
                        limit));
    }

    public void assertStorageAvailable(String userId, long additionalBytes) {
        long currentUsed = savedGameRepository.sumUncompressedBytesByUserId(userId)
                + saveVersionRepository.sumUncompressedBytesByUserId(userId)
                + replayRepository.sumUncompressedBytesByUserId(userId)
                + checkpointRepository.sumUncompressedBytesByUserId(userId)
                + timelineRepository.sumUncompressedBytesByUserId(userId);
        if (currentUsed + additionalBytes > props.getMaxTotalPlayerStorageBytes()) {
            throw new ApiException(
                    HttpStatus.INSUFFICIENT_STORAGE,
                    "STORAGE_QUOTA_EXCEEDED",
                    "Player storage quota (" + props.getMaxTotalPlayerStorageBytes() + " bytes) exceeded.");
        }
    }
}
