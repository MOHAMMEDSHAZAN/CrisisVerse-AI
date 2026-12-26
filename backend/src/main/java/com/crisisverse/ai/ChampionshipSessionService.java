package com.crisisverse.ai;

import com.crisisverse.ai.ChampionshipDtos.ChampionshipSessionResponse;
import com.crisisverse.ai.ChampionshipDtos.CompleteChampionshipRequest;
import com.crisisverse.ai.ChampionshipDtos.CreateChampionshipRequest;
import com.crisisverse.common.ApiException;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ChampionshipSessionService {
    private final ChampionshipSessionRepository repository;

    public ChampionshipSessionService(ChampionshipSessionRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public ChampionshipSessionResponse createSession(UUID playerId, CreateChampionshipRequest req) {
        ChampionshipSession session = new ChampionshipSession(
                UUID.randomUUID(),
                playerId,
                req.scenarioId(),
                req.difficultyLevel(),
                req.matchSeed(),
                req.opponentType(),
                req.modelId(),
                req.modelVersion(),
                "1.0.0");
        return toDto(repository.save(session));
    }

    @Transactional
    public ChampionshipSessionResponse completeSession(
            UUID playerId, UUID sessionId, CompleteChampionshipRequest req) {
        ChampionshipSession session = repository
                .findByIdAndPlayerId(sessionId, playerId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "CHAMPIONSHIP_NOT_FOUND", "Championship session not found."));
        if ("COMPLETED".equals(session.getStatus())) {
            throw new ApiException(
                    HttpStatus.CONFLICT, "ALREADY_COMPLETED", "Championship session already completed.");
        }
        session.complete(
                req.humanScore(),
                req.aiScore(),
                req.winner(),
                req.mixedPolicy(),
                req.replayPayload());
        return toDto(repository.save(session));
    }

    @Transactional(readOnly = true)
    public List<ChampionshipSessionResponse> listRecent(UUID playerId) {
        return repository.findTop20ByPlayerIdOrderByCreatedAtDesc(playerId).stream()
                .map(ChampionshipSessionService::toDto)
                .toList();
    }

    private static ChampionshipSessionResponse toDto(ChampionshipSession s) {
        return new ChampionshipSessionResponse(
                s.getId(),
                s.getScenarioId(),
                s.getDifficultyLevel(),
                s.getMatchSeed(),
                s.getOpponentType(),
                s.getModelId(),
                s.getModelVersion(),
                s.getEnvironmentVersion(),
                s.getStatus(),
                s.getHumanScore(),
                s.getAiScore(),
                s.getWinner(),
                s.isMixedPolicy(),
                s.getVerificationStatus(),
                s.getCreatedAt(),
                s.getCompletedAt());
    }
}
