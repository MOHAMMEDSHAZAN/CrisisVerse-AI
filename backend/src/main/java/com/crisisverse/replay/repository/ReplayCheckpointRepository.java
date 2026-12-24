package com.crisisverse.replay.repository;

import com.crisisverse.replay.entity.ReplayCheckpoint;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReplayCheckpointRepository extends JpaRepository<ReplayCheckpoint, String> {
    List<ReplayCheckpoint> findByReplayIdOrderBySimulationTickAsc(String replayId);
    Optional<ReplayCheckpoint> findByIdAndReplayId(String id, String replayId);
    void deleteByReplayId(String replayId);

    @Query("SELECT COALESCE(SUM(c.uncompressedSizeBytes), 0) FROM ReplayCheckpoint c WHERE c.userId = :userId")
    long sumUncompressedBytesByUserId(@Param("userId") String userId);
}
