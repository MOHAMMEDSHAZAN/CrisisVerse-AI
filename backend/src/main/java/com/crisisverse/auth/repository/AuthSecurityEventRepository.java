package com.crisisverse.auth.repository;

import com.crisisverse.auth.entity.AuthSecurityEvent;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthSecurityEventRepository extends JpaRepository<AuthSecurityEvent, String> {

    Page<AuthSecurityEvent> findByUserIdOrderByCreatedAtDesc(String userId, Pageable pageable);

    @Modifying
    @Query("DELETE FROM AuthSecurityEvent e WHERE e.createdAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
