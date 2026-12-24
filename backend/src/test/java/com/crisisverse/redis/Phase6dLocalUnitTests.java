package com.crisisverse.redis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.cache.CacheKeys;
import com.crisisverse.ratelimit.InMemoryRateLimiter;
import com.crisisverse.ratelimit.RateLimitPolicyRegistry;
import com.crisisverse.ratelimit.RateLimiter.RateLimitDecision;
import com.crisisverse.ratelimit.RateLimiter.RateLimitPolicy;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Phase6dLocalUnitTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void cacheKeysAreDeterministicAndCollisionFreeForSpatialQueries() {
        String k1 = CacheKeys.spatialNearby("crisisverse:v1", "synth-city-v1", "1.0.0", 77.59, 12.97, 2000, "HOSPITAL", true, 10);
        String k2 = CacheKeys.spatialNearby("crisisverse:v1", "synth-city-v1", "1.0.0", 77.59, 12.97, 2000, "HOSPITAL", true, 10);
        String k3 = CacheKeys.spatialNearby("crisisverse:v1", "synth-city-v1", "1.0.0", 77.5901, 12.97, 2000, "HOSPITAL", true, 10);
        String k4 = CacheKeys.spatialNearby("crisisverse:v1", "synth-city-v1", "1.0.1", 77.59, 12.97, 2000, "HOSPITAL", true, 10);

        assertThat(k1).isEqualTo(k2).startsWith("crisisverse:v1:cache:spatial:nearby:");
        assertThat(k1).isNotEqualTo(k3);
        assertThat(k1).isNotEqualTo(k4);
    }

    @Test
    void inMemoryRateLimiterEnforcesBurstAndIsolatesGroupsAndUsers() {
        InMemoryRateLimiter limiter = new InMemoryRateLimiter();
        RateLimitPolicy policy = new RateLimitPolicy("TEST_GROUP", 2, 0.1, 60, true);

        RateLimitDecision d1 = limiter.checkAndConsume(policy, "u_1");
        RateLimitDecision d2 = limiter.checkAndConsume(policy, "u_1");
        RateLimitDecision d3 = limiter.checkAndConsume(policy, "u_1");
        RateLimitDecision otherUser = limiter.checkAndConsume(policy, "u_2");

        assertThat(d1.allowed()).isTrue();
        assertThat(d2.allowed()).isTrue();
        assertThat(d3.allowed()).isFalse();
        assertThat(d3.retryAfterSeconds()).isGreaterThanOrEqualTo(1);
        assertThat(d3.mode()).isEqualTo("LOCAL_MEMORY");
        assertThat(otherUser.allowed()).isTrue();
    }

    @Test
    void infrastructureStatusReportsLocalH2AndDisabledCacheGracefully() throws Exception {
        mockMvc.perform(get("/api/v1/infrastructure/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.backendStatus").value("UP"))
                .andExpect(jsonPath("$.spatialAvailable").value(false))
                .andExpect(jsonPath("$.cacheMode").value("DISABLED_CACHE"))
                .andExpect(jsonPath("$.rateLimiterMode").value("LOCAL_MEMORY"));

        // Ensure RateLimitPolicyRegistry normalizes routes into bounded groups
        RateLimitPolicyRegistry reg = new RateLimitPolicyRegistry();
        assertThat(reg.resolve("POST", "/api/v1/auth/login").group()).isEqualTo("AUTH_LOGIN");
        assertThat(reg.resolve("GET", "/api/v1/unknown/arbitrary/12345").group()).isEqualTo("API_GENERAL");
    }
}
