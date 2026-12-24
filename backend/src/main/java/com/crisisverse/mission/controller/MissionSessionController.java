package com.crisisverse.mission.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.mission.service.MissionSessionService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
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
@RequestMapping("/api/v1/mission-sessions")
public class MissionSessionController {
    private final MissionSessionService service;

    public MissionSessionController(MissionSessionService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<MissionSessionService.MissionSessionView> create(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody MissionSessionService.CreateSessionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createSession(principal.userId(), request));
    }

    @GetMapping
    public ResponseEntity<Page<MissionSessionService.MissionSessionView>> list(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(service.listSessions(principal.userId(), pageable));
    }

    @GetMapping("/{sessionId}")
    public ResponseEntity<MissionSessionService.MissionSessionView> get(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String sessionId) {
        return ResponseEntity.ok(service.getSession(principal.userId(), sessionId));
    }

    @PostMapping("/{sessionId}/start")
    public ResponseEntity<MissionSessionService.MissionSessionView> start(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String sessionId) {
        return ResponseEntity.ok(service.startSession(principal.userId(), sessionId));
    }

    @PostMapping("/{sessionId}/complete")
    public ResponseEntity<MissionSessionService.MissionSessionView> complete(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String sessionId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody MissionSessionService.CompleteSessionRequest request) {
        return ResponseEntity.ok(
                service.completeSession(principal.userId(), sessionId, request, idempotencyKey));
    }

    @PostMapping("/{sessionId}/abandon")
    public ResponseEntity<MissionSessionService.MissionSessionView> abandon(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String sessionId) {
        return ResponseEntity.ok(service.abandonSession(principal.userId(), sessionId));
    }
}
