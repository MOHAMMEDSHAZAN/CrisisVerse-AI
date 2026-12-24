package com.crisisverse.savegame.repository;

import com.crisisverse.savegame.entity.SaveSlotType;
import com.crisisverse.savegame.entity.SavedGame;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SavedGameRepository extends JpaRepository<SavedGame, String> {
    Page<SavedGame> findByUserId(String userId, Pageable pageable);
    Optional<SavedGame> findByUserIdAndSlotKey(String userId, String slotKey);
    long countByUserIdAndSlotType(String userId, SaveSlotType slotType);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM SavedGame s WHERE s.id = :id")
    Optional<SavedGame> findByIdForUpdate(@Param("id") String id);

    @Query("SELECT COALESCE(SUM(s.uncompressedSizeBytes), 0) FROM SavedGame s WHERE s.userId = :userId")
    long sumUncompressedBytesByUserId(@Param("userId") String userId);
}
