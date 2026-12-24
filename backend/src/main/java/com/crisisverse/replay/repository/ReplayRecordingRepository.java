package com.crisisverse.replay.repository;

import com.crisisverse.replay.entity.ReplayRecording;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReplayRecordingRepository extends JpaRepository<ReplayRecording, String> {
    Page<ReplayRecording> findByUserId(String userId, Pageable pageable);
    long countByUserId(String userId);

    @Query("SELECT COALESCE(SUM(r.uncompressedSizeBytes), 0) FROM ReplayRecording r WHERE r.userId = :userId")
    long sumUncompressedBytesByUserId(@Param("userId") String userId);
}
