package com.crisisverse.ai;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChampionshipSessionRepository extends JpaRepository<ChampionshipSession, UUID> {
    List<ChampionshipSession> findTop20ByPlayerIdOrderByCreatedAtDesc(UUID playerId);

    Optional<ChampionshipSession> findByIdAndPlayerId(UUID id, UUID playerId);
}
