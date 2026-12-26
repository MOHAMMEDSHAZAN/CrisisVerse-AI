package com.crisisverse.ai;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiDecisionAuditRepository extends JpaRepository<AiDecisionAudit, UUID> {
    List<AiDecisionAudit> findTop20ByPlayerIdOrderByCreatedAtDesc(UUID playerId);
}
