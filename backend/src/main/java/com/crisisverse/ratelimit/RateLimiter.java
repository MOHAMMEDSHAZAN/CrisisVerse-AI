package com.crisisverse.ratelimit;

/**
 * Abstraction for local in-memory and distributed Redis rate limiters.
 */
public interface RateLimiter {

    record RateLimitPolicy(
            String group,
            int capacity,
            double refillTokensPerSecond,
            int ttlSeconds,
            boolean failClosedOnRedisError) {}

    record RateLimitDecision(
            boolean allowed,
            int remaining,
            int limit,
            long retryAfterSeconds,
            String mode,
            boolean dependencyUnavailable) {}

    RateLimitDecision checkAndConsume(RateLimitPolicy policy, String hashedIdentity);
}
