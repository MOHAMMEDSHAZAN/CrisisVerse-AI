package com.crisisverse.player.repository;

import com.crisisverse.player.entity.PlayerProfile;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PlayerProfileRepository extends JpaRepository<PlayerProfile, String> {
    Optional<PlayerProfile> findByUserId(String userId);
    boolean existsByUserId(String userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PlayerProfile p WHERE p.userId = :userId")
    Optional<PlayerProfile> findByUserIdForUpdate(@Param("userId") String userId);
}
