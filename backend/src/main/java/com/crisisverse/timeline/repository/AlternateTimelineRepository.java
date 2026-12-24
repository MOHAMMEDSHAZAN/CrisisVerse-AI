package com.crisisverse.timeline.repository;

import com.crisisverse.timeline.entity.AlternateTimeline;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AlternateTimelineRepository extends JpaRepository<AlternateTimeline, String> {
    Page<AlternateTimeline> findByUserId(String userId, Pageable pageable);
    List<AlternateTimeline> findByParentReplayIdAndUserIdOrderByCreatedAtDesc(String parentReplayId, String userId);
    long countByUserId(String userId);
    boolean existsByParentReplayId(String parentReplayId);
    boolean existsByParentTimelineId(String parentTimelineId);

    @Query("SELECT COALESCE(SUM(t.uncompressedSizeBytes), 0) FROM AlternateTimeline t WHERE t.userId = :userId")
    long sumUncompressedBytesByUserId(@Param("userId") String userId);
}
