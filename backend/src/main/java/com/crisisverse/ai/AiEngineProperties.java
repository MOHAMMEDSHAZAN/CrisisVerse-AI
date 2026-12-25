package com.crisisverse.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AiEngineProperties {
    private final boolean enabled;
    private final String baseUrl;
    private final long timeoutMs;
    private final int failureThreshold;
    private final long openCooldownMs;

    public AiEngineProperties(
            @Value("${crisisverse.ai.enabled:false}") boolean enabled,
            @Value("${crisisverse.ai.base-url:http://localhost:8090}") String baseUrl,
            @Value("${crisisverse.ai.timeout-ms:250}") long timeoutMs,
            @Value("${crisisverse.ai.failure-threshold:3}") int failureThreshold,
            @Value("${crisisverse.ai.open-cooldown-ms:15000}") long openCooldownMs) {
        this.enabled = enabled;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.timeoutMs = Math.max(50L, timeoutMs);
        this.failureThreshold = Math.max(1, failureThreshold);
        this.openCooldownMs = Math.max(500L, openCooldownMs);
    }

    public boolean isEnabled() {
        return enabled;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public long getTimeoutMs() {
        return timeoutMs;
    }

    public int getFailureThreshold() {
        return failureThreshold;
    }

    public long getOpenCooldownMs() {
        return openCooldownMs;
    }
}
