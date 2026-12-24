package com.crisisverse.ratelimit;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Thread-safe local token-bucket rate limiter for explicit local H2 / non-Redis development mode.
 */
@Component
public class InMemoryRateLimiter implements RateLimiter {
    private static final class Bucket {
        double tokens;
        long lastRefillNanos;

        Bucket(double tokens, long lastRefillNanos) {
            this.tokens = tokens;
            this.lastRefillNanos = lastRefillNanos;
        }
    }

    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();
    private final Map<String, Integer> capacityOverrides = new ConcurrentHashMap<>();

    public void overrideCapacityForTest(String group, int capacity) {
        capacityOverrides.put(group, capacity);
        buckets.keySet().removeIf(k -> k.startsWith(group + ":"));
    }

    public void resetForTest() {
        capacityOverrides.clear();
        buckets.clear();
    }

    @Override
    public RateLimitDecision checkAndConsume(RateLimitPolicy policy, String hashedIdentity) {
        int capacity = capacityOverrides.getOrDefault(policy.group(), policy.capacity());
        double refillRate = policy.refillTokensPerSecond();
        String key = policy.group() + ":" + hashedIdentity;
        long nowNanos = System.nanoTime();

        Bucket bucket = buckets.computeIfAbsent(key, k -> new Bucket(capacity, nowNanos));
        synchronized (bucket) {
            double elapsedSec = Math.max(0.0, (nowNanos - bucket.lastRefillNanos) / 1_000_000_000.0);
            bucket.tokens = Math.min(capacity, bucket.tokens + elapsedSec * refillRate);
            bucket.lastRefillNanos = nowNanos;

            if (bucket.tokens >= 1.0) {
                bucket.tokens -= 1.0;
                return new RateLimitDecision(
                        true, (int) Math.floor(bucket.tokens), capacity, 0, "LOCAL_MEMORY", false);
            }
            long retryAfter = refillRate > 0
                    ? Math.max(1L, (long) Math.ceil((1.0 - bucket.tokens) / refillRate))
                    : 60L;
            return new RateLimitDecision(false, 0, capacity, retryAfter, "LOCAL_MEMORY", false);
        }
    }
}
