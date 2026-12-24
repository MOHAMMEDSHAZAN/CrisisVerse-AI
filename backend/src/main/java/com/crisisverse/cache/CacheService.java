package com.crisisverse.cache;

import com.crisisverse.redis.RedisInfrastructureManager;
import com.crisisverse.redis.RedisProperties;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Cache-aside service backed by Redis (StringRedisTemplate + Jackson JSON).
 * Provides intra-instance single-flight stampede protection, bounded TTL jitter,
 * automatic DB fallback with failure cooldown, and post-commit invalidation.
 */
@Service
public class CacheService {
    private static final Logger log = LoggerFactory.getLogger(CacheService.class);
    private static final long FAILURE_COOLDOWN_MS = 5_000L;

    private final RedisInfrastructureManager redisManager;
    private final RedisProperties props;
    private final ObjectMapper objectMapper;
    private final MeterRegistry meterRegistry;

    private final ConcurrentHashMap<String, CompletableFuture<Object>> inFlight = new ConcurrentHashMap<>();
    private final AtomicLong circuitOpenUntilMs = new AtomicLong(0L);

    public CacheService(
            RedisInfrastructureManager redisManager,
            RedisProperties props,
            ObjectMapper objectMapper,
            Optional<MeterRegistry> meterRegistry) {
        this.redisManager = redisManager;
        this.props = props;
        this.objectMapper = objectMapper;
        this.meterRegistry = meterRegistry.orElse(null);
    }

    @SuppressWarnings("unchecked")
    public <T> T getOrLoad(
            String cacheName,
            String key,
            long ttlSeconds,
            TypeReference<T> typeRef,
            Supplier<T> dbLoader) {
        StringRedisTemplate template = redisManager.getCacheRedisTemplate();
        if (!props.isCacheEnabled() || template == null) {
            return loadDirect(cacheName, dbLoader);
        }

        if (System.currentTimeMillis() < circuitOpenUntilMs.get()) {
            recordMetric("crisisverse.cache.fallbacks", cacheName);
            return loadDirect(cacheName, dbLoader);
        }

        try {
            String cachedJson = template.opsForValue().get(key);
            if (cachedJson != null) {
                recordMetric("crisisverse.cache.hits", cacheName);
                return objectMapper.readValue(cachedJson, typeRef);
            }
        } catch (Exception ex) {
            tripCircuit(cacheName, ex);
            return loadDirect(cacheName, dbLoader);
        }

        recordMetric("crisisverse.cache.misses", cacheName);

        // Single-flight stampede protection per key within this backend instance
        CompletableFuture<Object> myFuture = new CompletableFuture<>();
        CompletableFuture<Object> existingFuture = inFlight.putIfAbsent(key, myFuture);
        if (existingFuture != null) {
            try {
                return (T) existingFuture.join();
            } catch (Exception ex) {
                return loadDirect(cacheName, dbLoader);
            }
        }

        try {
            T loaded = loadDirect(cacheName, dbLoader);
            if (loaded != null && System.currentTimeMillis() >= circuitOpenUntilMs.get()) {
                try {
                    String json = objectMapper.writeValueAsString(loaded);
                    Duration ttl = applyJitter(ttlSeconds);
                    template.opsForValue().set(key, json, ttl);
                } catch (Exception ex) {
                    tripCircuit(cacheName, ex);
                }
            }
            myFuture.complete(loaded);
            return loaded;
        } catch (RuntimeException ex) {
            myFuture.completeExceptionally(ex);
            throw ex;
        } finally {
            inFlight.remove(key, myFuture);
        }
    }

    public void evictAfterCommit(String cacheName, String key) {
        if (!props.isCacheEnabled() || redisManager.getCacheRedisTemplate() == null) {
            return;
        }
        Runnable task = () -> {
            try {
                redisManager.getCacheRedisTemplate().delete(key);
                recordMetric("crisisverse.cache.invalidations", cacheName);
            } catch (Exception ex) {
                tripCircuit(cacheName, ex);
            }
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }

    private <T> T loadDirect(String cacheName, Supplier<T> dbLoader) {
        long start = System.nanoTime();
        try {
            return dbLoader.get();
        } finally {
            if (meterRegistry != null) {
                meterRegistry.timer("crisisverse.cache.load.duration", "cache", cacheName)
                        .record(Duration.ofNanos(System.nanoTime() - start));
            }
        }
    }

    private Duration applyJitter(long baseSeconds) {
        int pct = props.getTtlJitterPercent();
        if (pct <= 0 || baseSeconds <= 1) {
            return Duration.ofSeconds(Math.max(1, baseSeconds));
        }
        long maxDelta = Math.max(1, (baseSeconds * pct) / 100);
        long jitter = ThreadLocalRandom.current().nextLong(0, maxDelta + 1);
        return Duration.ofSeconds(baseSeconds + jitter);
    }

    private void tripCircuit(String cacheName, Exception ex) {
        circuitOpenUntilMs.set(System.currentTimeMillis() + FAILURE_COOLDOWN_MS);
        recordMetric("crisisverse.cache.failures", cacheName);
        recordMetric("crisisverse.cache.fallbacks", cacheName);
        log.warn("Redis cache failure on [{}]; falling back to DB for {}ms: {}",
                cacheName, FAILURE_COOLDOWN_MS, ex.getMessage());
    }

    private void recordMetric(String name, String cacheName) {
        if (meterRegistry != null) {
            meterRegistry.counter(name, "cache", cacheName).increment();
        }
    }

    public void resetCircuitForTest() {
        circuitOpenUntilMs.set(0L);
    }
}
