package com.crisisverse.timeline.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.timeline.service.TimelineService;
import com.crisisverse.timeline.service.TimelineService.CreateTimelineRequest;
import com.crisisverse.timeline.service.TimelineService.RenameTimelineRequest;
import com.crisisverse.timeline.service.TimelineService.TimelineDetailView;
import com.crisisverse.timeline.service.TimelineService.TimelineMetadataView;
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
@RequestMapping("/api/v1")
public class TimelineController {
    private final TimelineService timelineService;

    public TimelineController(TimelineService timelineService) {
        this.timelineService = timelineService;
    }

    @PostMapping("/timelines")
    @ResponseStatus(HttpStatus.CREATED)
    public TimelineMetadataView createTimeline(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody CreateTimelineRequest request) {
        return timelineService.createTimeline(principal.userId(), request);
    }

    @GetMapping("/timelines")
    public Page<TimelineMetadataView> listTimelines(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return timelineService.listTimelines(principal.userId(), pageable);
    }

    @GetMapping("/timelines/{timelineId}")
    public TimelineDetailView getTimeline(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String timelineId) {
        return timelineService.getTimeline(principal.userId(), timelineId);
    }

    @PatchMapping("/timelines/{timelineId}/metadata")
    public TimelineMetadataView renameTimeline(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String timelineId,
            @Valid @RequestBody RenameTimelineRequest request) {
        return timelineService.renameTimeline(principal.userId(), timelineId, request);
    }

    @DeleteMapping("/timelines/{timelineId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTimeline(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String timelineId) {
        timelineService.deleteTimeline(principal.userId(), timelineId);
    }

    @GetMapping("/replays/{replayId}/timelines")
    public List<TimelineMetadataView> listTimelinesForReplay(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String replayId) {
        return timelineService.listTimelinesForReplay(principal.userId(), replayId);
    }
}
