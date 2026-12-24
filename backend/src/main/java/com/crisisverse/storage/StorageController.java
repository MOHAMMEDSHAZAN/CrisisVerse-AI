package com.crisisverse.storage;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.storage.StorageQuotaService.StorageUsageView;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/storage")
public class StorageController {
    private final StorageQuotaService quotaService;

    public StorageController(StorageQuotaService quotaService) {
        this.quotaService = quotaService;
    }

    @GetMapping("/usage")
    public StorageUsageView getUsage(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return quotaService.getUsage(principal.userId());
    }
}
