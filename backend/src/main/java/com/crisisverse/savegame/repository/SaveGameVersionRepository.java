package com.crisisverse.savegame.repository;

import com.crisisverse.savegame.entity.SaveGameVersion;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SaveGameVersionRepository extends JpaRepository<SaveGameVersion, String> {
    List<SaveGameVersion> findBySaveGameIdOrderByRevisionNumberDesc(String saveGameId);
    Optional<SaveGameVersion> findByIdAndSaveGameId(String id, String saveGameId);

    @Query("SELECT COALESCE(SUM(v.uncompressedSizeBytes), 0) FROM SaveGameVersion v WHERE v.userId = :userId")
    long sumUncompressedBytesByUserId(@Param("userId") String userId);
}
