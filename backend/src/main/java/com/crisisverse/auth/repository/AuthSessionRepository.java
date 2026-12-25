package com.crisisverse.auth.repository;

import com.crisisverse.auth.entity.AuthSession;
import com.crisisverse.auth.entity.AuthSessionStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthSessionRepository extends JpaRepository<AuthSession, String> {

    Optional<AuthSession> findByFamilyId(String familyId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM AuthSession s WHERE s.id = :id")
    Optional<AuthSession> findByIdForUpdate(@Param("id") String id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM AuthSession s WHERE s.familyId = :familyId")
    Optional<AuthSession> findByFamilyIdForUpdate(@Param("familyId") String familyId);

    Page<AuthSession> findByUserIdOrderByLastActivityAtDesc(String userId, Pageable pageable);

    List<AuthSession> findByUserIdAndStatus(String userId, AuthSessionStatus status);

    @Modifying
    @Query("""
            UPDATE AuthSession s
            SET s.status = :targetStatus, s.revocationReason = :reason, s.revokedAt = :now
            WHERE s.userId = :userId AND s.status = com.crisisverse.auth.entity.AuthSessionStatus.ACTIVE
            """)
    int revokeAllActiveByUserId(
            @Param("userId") String userId,
            @Param("targetStatus") AuthSessionStatus targetStatus,
            @Param("reason") String reason,
            @Param("now") Instant now);

    @Modifying
    @Query("""
            UPDATE AuthSession s
            SET s.status = com.crisisverse.auth.entity.AuthSessionStatus.REVOKED,
                s.revocationReason = :reason,
                s.revokedAt = :now
            WHERE s.userId = :userId AND s.id <> :keepSessionId
              AND s.status = com.crisisverse.auth.entity.AuthSessionStatus.ACTIVE
            """)
    int revokeOtherActiveByUserId(
            @Param("userId") String userId,
            @Param("keepSessionId") String keepSessionId,
            @Param("reason") String reason,
            @Param("now") Instant now);

    @Modifying
    @Query("DELETE FROM AuthSession s WHERE s.expiresAt < :cutoff")
    int deleteExpiredBefore(@Param("cutoff") Instant cutoff);
}
