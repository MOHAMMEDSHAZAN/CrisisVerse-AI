package com.crisisverse.replay.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.replay.service.ReplayService;
import com.crisisverse.replay.service.ReplayService.CheckpointDetailView;
import com.crisisverse.replay.service.ReplayService.CheckpointMetadataView;
import com.crisisverse.replay.service.ReplayService.RenameReplayRequest;
import com.crisisverse.replay.service.ReplayService.ReplayDetailView;
import com.crisisverse.replay.service.ReplayService.ReplayMetadataView;
import com.crisisverse.replay.service.ReplayService.UploadReplayRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/replays")
public class ReplayController {
    private final ReplayService replayService;

    public ReplayController(ReplayService replayService) {
        this.replayService = replayService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReplayMetadataView uploadReplay(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody UploadReplayRequest request) {
        return replayService.uploadReplay(principal.userId(), request);
    }

    @GetMapping
    public Page<ReplayMetadataView> listReplays(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return replayService.listReplays(principal.userId(), pageable);
    }

    @GetMapping("/{replayId}")
    public ReplayDetailView getReplay(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String replayId) {
        return replayService.getReplay(principal.userId(), replayId);
    }

    @PatchMapping("/{replayId}/metadata")
    public ReplayMetadataView renameReplay(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String replayId,
            @Valid @RequestBody RenameReplayRequest request) {
        return replayService.renameReplay(principal.userId(), replayId, request);
    }

    @DeleteMapping("/{replayId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteReplay(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String replayId) {
        replayService.deleteReplay(principal.userId(), replayId);
    }

    @GetMapping("/{replayId}/checkpoints")
    public List<CheckpointMetadataView> listCheckpoints(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String replayId) {
        return replayService.listCheckpoints(principal.userId(), replayId);
    }

    @GetMapping("/{replayId}/checkpoints/{checkpointId}")
    public CheckpointDetailView getCheckpoint(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String replayId,
            @PathVariable String checkpointId) {
        return replayService.getCheckpoint(principal.userId(), replayId, checkpointId);
    }
}
