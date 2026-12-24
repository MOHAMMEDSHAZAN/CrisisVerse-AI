package com.crisisverse.ratelimit;

import com.crisisverse.redis.RedisInfrastructureManager;
import com.crisisverse.redis.RedisProperties;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

/**
 * Atomic distributed token-bucket rate limiter backed by a dedicated Security Redis instance.
 * Uses a Lua script with server-controlled Redis TIME to ensure atomic read-refill-consume.
 */
@Component
public class RedisRateLimiter implements RateLimiter {
    private static final Logger log = LoggerFactory.getLogger(RedisRateLimiter.class);

    private static final String TOKEN_BUCKET_LUA = """
            local key = KEYS[1]
            local capacity = tonumber(ARGV[1])
            local refill_per_sec = tonumber(ARGV[2])
            local ttl_sec = tonumber(ARGV[3])

            local t = redis.call('TIME')
            local now_ms = (tonumber(t[1]) * 1000) + math.floor(tonumber(t[2]) / 1000)

            local data = redis.call('HMGET', key, 'tokens', 'last_ms')
            local tokens = tonumber(data[1])
            local last_ms = tonumber(data[2])

            if tokens == nil or last_ms == nil then
                tokens = capacity
                last_ms = now_ms
            else
                local elapsed_sec = math.max(0, (now_ms - last_ms) / 1000.0)
                tokens = math.min(capacity, tokens + (elapsed_sec * refill_per_sec))
                last_ms = now_ms
            end

            local allowed = 0
            local retry_after = 0
            if tokens >= 1.0 then
                tokens = tokens - 1.0
                allowed = 1
            else
                if refill_per_sec > 0 then
                    retry_after = math.max(1, math.ceil((1.0 - tokens) / refill_per_sec))
                else
                    retry_after = ttl_sec
                end
            end

            redis.call('HSET', key, 'tokens', tostring(tokens), 'last_ms', tostring(last_ms))
            redis.call('EXPIRE', key, ttl_sec)

            return {allowed, math.floor(tokens), retry_after}
            """;

    private final RedisInfrastructureManager redisManager;
    private final RedisProperties props;
    private final InMemoryRateLimiter fallbackLimiter;
    private final MeterRegistry meterRegistry;
    private final DefaultRedisScript<List> script;

    @SuppressWarnings("rawtypes")
    public RedisRateLimiter(
            RedisInfrastructureManager redisManager,
            RedisProperties props,
            InMemoryRateLimiter fallbackLimiter,
            Optional<MeterRegistry> meterRegistry) {
        this.redisManager = redisManager;
        this.props = props;
        this.fallbackLimiter = fallbackLimiter;
        this.meterRegistry = meterRegistry.orElse(null);
        this.script = new DefaultRedisScript<>();
        this.script.setScriptText(TOKEN_BUCKET_LUA);
        this.script.setResultType(List.class);
    }

    @Override
    public RateLimitDecision checkAndConsume(RateLimitPolicy policy, String hashedIdentity) {
        long start = System.nanoTime();
        StringRedisTemplate template = redisManager.getSecurityRedisTemplate();
        if (!props.isSecurityEnabled() || template == null) {
            if (props.isSecurityFailClosed() && policy.failClosedOnRedisError()) {
                // Only fail closed when security Redis is expected; in local H2 dev security.enabled=false
                // so we use explicit LOCAL_MEMORY mode.
                return fallbackLimiter.checkAndConsume(policy, hashedIdentity);
            }
            return fallbackLimiter.checkAndConsume(policy, hashedIdentity);
        }

        String redisKey = props.getKeyPrefix() + ":ratelimit:" + policy.group() + ":" + hashedIdentity;
        try {
            @SuppressWarnings("unchecked")
            List<Long> res = template.execute(
                    script,
                    List.of(redisKey),
                    String.valueOf(policy.capacity()),
                    String.valueOf(policy.refillTokensPerSecond()),
                    String.valueOf(policy.ttlSeconds()));

            if (res == null || res.size() < 3) {
                throw new IllegalStateException("Unexpected Redis Lua script response");
            }

            boolean allowed = res.get(0) == 1L;
            int remaining = res.get(1).intValue();
            long retryAfter = res.get(2);

            recordOutcome(policy.group(), allowed);
            return new RateLimitDecision(
                    allowed, remaining, policy.capacity(), retryAfter, "REDIS_DISTRIBUTED", false);
        } catch (Exception ex) {
            if (meterRegistry != null) {
                meterRegistry.counter("crisisverse.ratelimit.security_failures", "group", policy.group()).increment();
            }
            log.warn("Security Redis failure for group [{}]: {}", policy.group(), ex.getMessage());
            if (props.isSecurityFailClosed() && policy.failClosedOnRedisError()) {
                return new RateLimitDecision(
                        false, 0, policy.capacity(), 5L, "REDIS_UNAVAILABLE", true);
            }
            return fallbackLimiter.checkAndConsume(policy, hashedIdentity);
        } finally {
            if (meterRegistry != null) {
                meterRegistry.timer("crisisverse.ratelimit.duration", "group", policy.group())
                        .record(Duration.ofNanos(System.nanoTime() - start));
            }
        }
    }

    private void recordOutcome(String group, boolean allowed) {
        if (meterRegistry != null) {
            meterRegistry.counter(
                    allowed ? "crisisverse.ratelimit.allowed" : "crisisverse.ratelimit.rejected",
                    "group",
                    group)
                    .increment();
        }
    }
}
