package com.crisisverse.mission.repository;

import com.crisisverse.mission.entity.MissionSession;
import com.crisisverse.mission.entity.MissionSessionStatus;
import com.crisisverse.mission.entity.VerificationStatus;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MissionSessionRepository extends JpaRepository<MissionSession, String> {
    Page<MissionSession> findAllByUserIdOrderByCreatedAtDesc(String userId, Pageable pageable);

    Optional<MissionSession> findByIdempotencyKey(String idempotencyKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT ms FROM MissionSession ms WHERE ms.id = :id")
    Optional<MissionSession> findByIdForUpdate(@Param("id") String id);

    long countByUserId(String userId);
    long countByUserIdAndStatus(String userId, MissionSessionStatus status);
    long countByUserIdAndStatusAndVerificationStatus(
            String userId, MissionSessionStatus status, VerificationStatus verificationStatus);

    @Query("SELECT COALESCE(SUM(ms.reportedCiviliansRescued), 0) FROM MissionSession ms WHERE ms.userId = :userId")
    long sumReportedCiviliansRescued(@Param("userId") String userId);

    @Query("SELECT COALESCE(SUM(ms.reportedCiviliansRescued), 0) FROM MissionSession ms WHERE ms.userId = :userId AND ms.verificationStatus = 'VERIFIED'")
    long sumVerifiedCiviliansRescued(@Param("userId") String userId);

    @Query("SELECT COALESCE(MAX(ms.reportedScore), 0) FROM MissionSession ms WHERE ms.userId = :userId AND ms.status = 'COMPLETED'")
    int maxReportedScore(@Param("userId") String userId);

    @Query("SELECT COALESCE(MAX(ms.reportedScore), 0) FROM MissionSession ms WHERE ms.userId = :userId AND ms.status = 'COMPLETED' AND ms.verificationStatus = 'VERIFIED'")
    int maxVerifiedScore(@Param("userId") String userId);
}
