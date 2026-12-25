package com.crisisverse.auth.repository;

import com.crisisverse.auth.entity.UserAccount;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserAccountRepository extends JpaRepository<UserAccount, String> {
    Optional<UserAccount> findByUsername(String username);
    Optional<UserAccount> findByEmail(String email);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);

    @Modifying
    @Query("UPDATE UserAccount u SET u.securityVersion = u.securityVersion + 1, u.updatedAt = :now WHERE u.id = :userId")
    int incrementSecurityVersion(@Param("userId") String userId, @Param("now") Instant now);
}
