package com.crisisverse.ai;

import com.crisisverse.ai.AiBridgeDtos.AiRecommendationResponse;
import com.crisisverse.ai.AiBridgeDtos.AiStatusResponse;
import com.crisisverse.ai.AiBridgeDtos.ObservationStateV1;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
public class AiAdvisorController {
    private final AiEngineClientService aiEngineClientService;

    public AiAdvisorController(AiEngineClientService aiEngineClientService) {
        this.aiEngineClientService = aiEngineClientService;
    }

    @GetMapping("/status")
    public ResponseEntity<AiStatusResponse> status() {
        return ResponseEntity.ok(aiEngineClientService.getStatus());
    }

    @PostMapping("/recommend")
    public ResponseEntity<AiRecommendationResponse> recommend(
            @Valid @RequestBody ObservationStateV1 observation,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId) {
        return ResponseEntity.ok(aiEngineClientService.recommendAction(observation, correlationId));
    }
}
