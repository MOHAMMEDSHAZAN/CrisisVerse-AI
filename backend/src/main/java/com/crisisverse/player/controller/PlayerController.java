package com.crisisverse.player.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.mission.service.MissionSessionService;
import com.crisisverse.player.dto.PlayerDtos;
import com.crisisverse.player.service.PlayerProfileService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/players/me")
public class PlayerController {
    private final PlayerProfileService profileService;
    private final MissionSessionService sessionService;

    public PlayerController(
            PlayerProfileService profileService,
            MissionSessionService sessionService) {
        this.profileService = profileService;
        this.sessionService = sessionService;
    }

    @GetMapping
    public ResponseEntity<PlayerDtos.PlayerProfileView> getMe(
            @AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return ResponseEntity.ok(profileService.getProfile(principal.userId()));
    }

    @PatchMapping
    public ResponseEntity<PlayerDtos.PlayerProfileView> updateMe(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody PlayerDtos.UpdatePlayerProfileRequest request) {
        return ResponseEntity.ok(profileService.updateProfile(principal.userId(), request));
    }

    @GetMapping("/statistics")
    public ResponseEntity<PlayerDtos.PlayerStatisticsView> getStatistics(
            @AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return ResponseEntity.ok(profileService.getStatistics(principal.userId()));
    }

    @GetMapping("/achievements")
    public ResponseEntity<List<PlayerProfileService.AchievementStatusView>> getAchievements(
            @AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return ResponseEntity.ok(profileService.getAchievements(principal.userId()));
    }

    @GetMapping("/mission-history")
    public ResponseEntity<Page<MissionSessionService.MissionSessionView>> getMissionHistory(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(sessionService.listSessions(principal.userId(), pageable));
    }
}
