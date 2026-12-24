package com.crisisverse.redis;

import com.crisisverse.redis.RedisInfrastructureManager.CacheMode;
import com.crisisverse.redis.RedisInfrastructureManager.RateLimiterMode;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RedisHealthIndicators {

    @Bean("cacheRedis")
    public HealthIndicator cacheRedisHealthIndicator(RedisInfrastructureManager manager) {
        return () -> {
            CacheMode mode = manager.getCacheMode();
            if (mode == CacheMode.DISABLED_CACHE) {
                return Health.up().withDetail("mode", mode.name()).build();
            }
            if (mode == CacheMode.REDIS_DISTRIBUTED) {
                return Health.up().withDetail("mode", mode.name()).build();
            }
            // Cache outage is degraded (DB fallback active), not fatal application shutdown
            return Health.status("DEGRADED").withDetail("mode", mode.name()).build();
        };
    }

    @Bean("securityRedis")
    public HealthIndicator securityRedisHealthIndicator(RedisInfrastructureManager manager) {
        return () -> {
            RateLimiterMode mode = manager.getRateLimiterMode();
            if (mode == RateLimiterMode.LOCAL_MEMORY) {
                return Health.up().withDetail("mode", mode.name()).build();
            }
            if (mode == RateLimiterMode.REDIS_DISTRIBUTED) {
                return Health.up().withDetail("mode", mode.name()).build();
            }
            return Health.down().withDetail("mode", mode.name()).build();
        };
    }
}
