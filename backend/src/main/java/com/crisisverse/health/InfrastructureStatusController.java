package com.crisisverse.health;

import com.crisisverse.redis.RedisInfrastructureManager;
import com.crisisverse.spatial.dto.SpatialDtos.SpatialCapabilitiesView;
import com.crisisverse.spatial.service.SpatialQueryService;
import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes safe, non-sensitive infrastructure capability status for the frontend UI.
 * Never exposes Redis hostnames, ports, passwords, or internal security metrics.
 */
@RestController
@RequestMapping("/api/v1/infrastructure")
public class InfrastructureStatusController {
    private final SpatialQueryService spatialQueryService;
    private final RedisInfrastructureManager redisManager;

    public InfrastructureStatusController(
            SpatialQueryService spatialQueryService, RedisInfrastructureManager redisManager) {
        this.spatialQueryService = spatialQueryService;
        this.redisManager = redisManager;
    }

    public record InfrastructureStatusView(
            String backendStatus,
            String databaseProduct,
            boolean spatialAvailable,
            String cacheMode,
            String rateLimiterMode,
            Instant timestamp) {}

    @GetMapping("/status")
    public InfrastructureStatusView status() {
        SpatialCapabilitiesView cap = spatialQueryService.getCapabilities();
        return new InfrastructureStatusView(
                "UP",
                cap.databaseProduct(),
                cap.postgisAvailable(),
                redisManager.getCacheMode().name(),
                redisManager.getRateLimiterMode().name(),
                Instant.now());
    }
}
