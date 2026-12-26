package com.crisisverse.ai;

import com.crisisverse.ai.AiBridgeDtos.AiRecommendationResponse;
import com.crisisverse.ai.AiBridgeDtos.AiStatusResponse;
import com.crisisverse.ai.AiBridgeDtos.ObservationStateV1;
import com.crisisverse.ai.ChampionshipDtos.ChampionshipSessionResponse;
import com.crisisverse.ai.ChampionshipDtos.CompleteChampionshipRequest;
import com.crisisverse.ai.ChampionshipDtos.CreateChampionshipRequest;
import com.crisisverse.ai.ChampionshipDtos.ExperimentalModelInfo;
import com.crisisverse.ai.ChampionshipDtos.NeuralPredictRequest;
import com.crisisverse.ai.ChampionshipDtos.NeuralPredictResponse;
import com.crisisverse.auth.token.AuthenticatedPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
public class AiAdvisorController {
    private final AiEngineClientService aiEngineClientService;
    private final ChampionshipSessionService championshipSessionService;

    public AiAdvisorController(
            AiEngineClientService aiEngineClientService,
            ChampionshipSessionService championshipSessionService) {
        this.aiEngineClientService = aiEngineClientService;
        this.championshipSessionService = championshipSessionService;
    }

    @GetMapping("/status")
    public ResponseEntity<AiStatusResponse> status() {
        return ResponseEntity.ok(aiEngineClientService.getStatus());
    }

    @GetMapping("/models")
    public ResponseEntity<List<ExperimentalModelInfo>> models() {
        return ResponseEntity.ok(aiEngineClientService.listExperimentalModels());
    }

    @PostMapping("/recommend")
    public ResponseEntity<AiRecommendationResponse> recommend(
            @Valid @RequestBody ObservationStateV1 observation,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId) {
        return ResponseEntity.ok(aiEngineClientService.recommendAction(observation, correlationId));
    }

    @PostMapping("/inference/predict")
    public ResponseEntity<NeuralPredictResponse> predictNeural(
            @Valid @RequestBody NeuralPredictRequest request,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId) {
        return ResponseEntity.ok(aiEngineClientService.predictNeuralArena(request, correlationId));
    }

    @PostMapping("/championship/sessions")
    public ResponseEntity<ChampionshipSessionResponse> createChampionshipSession(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody CreateChampionshipRequest request) {
        UUID playerId = UUID.fromString(principal.userId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(championshipSessionService.createSession(playerId, request));
    }

    @PostMapping("/championship/sessions/{sessionId}/complete")
    public ResponseEntity<ChampionshipSessionResponse> completeChampionshipSession(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable UUID sessionId,
            @Valid @RequestBody CompleteChampionshipRequest request) {
        UUID playerId = UUID.fromString(principal.userId());
        return ResponseEntity.ok(
                championshipSessionService.completeSession(playerId, sessionId, request));
    }

    @GetMapping("/championship/sessions")
    public ResponseEntity<List<ChampionshipSessionResponse>> listChampionshipSessions(
            @AuthenticationPrincipal AuthenticatedPrincipal principal) {
        UUID playerId = UUID.fromString(principal.userId());
        return ResponseEntity.ok(championshipSessionService.listRecent(playerId));
    }
}
