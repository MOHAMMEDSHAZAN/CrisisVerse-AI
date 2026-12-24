package com.crisisverse.campaign.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.campaign.service.CampaignService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/campaign")
public class CampaignController {
    private final CampaignService campaignService;

    public CampaignController(CampaignService campaignService) {
        this.campaignService = campaignService;
    }

    @GetMapping("/missions")
    public ResponseEntity<List<CampaignService.MissionCatalogView>> listMissions() {
        return ResponseEntity.ok(campaignService.listMissions());
    }

    @GetMapping("/missions/{missionId}")
    public ResponseEntity<CampaignService.MissionCatalogView> getMission(@PathVariable String missionId) {
        return ResponseEntity.ok(campaignService.getMission(missionId));
    }

    @GetMapping("/progress")
    public ResponseEntity<List<CampaignService.CampaignProgressItemView>> getProgress(
            @AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return ResponseEntity.ok(campaignService.getPlayerProgress(principal.userId()));
    }
}
