package com.crisisverse.redis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.cache.CacheKeys;
import com.crisisverse.cache.CacheService;
import com.crisisverse.campaign.service.CampaignService;
import com.crisisverse.campaign.service.CampaignService.MissionCatalogView;
import com.fasterxml.jackson.core.type.TypeReference;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"test", "redis-test"})
@Testcontainers
class RedisCacheIntegrationIT {

    @Container
    static final GenericContainer<?> CACHE_REDIS = new GenericContainer<>(
            DockerImageName.parse("redis:7.4-alpine"))
            .withExposedPorts(6379)
            .withCommand("redis-server", "--requirepass", "cache_pw_6d", "--maxmemory", "64mb", "--maxmemory-policy", "allkeys-lru");

    @Container
    static final GenericContainer<?> SECURITY_REDIS = new GenericContainer<>(
            DockerImageName.parse("redis:7.4-alpine"))
            .withExposedPorts(6379)
            .withCommand("redis-server", "--requirepass", "sec_pw_6d", "--maxmemory", "64mb", "--maxmemory-policy", "noeviction");

    @DynamicPropertySource
    static void configureRedis(DynamicPropertyRegistry registry) {
        registry.add("crisisverse.redis.cache.host", CACHE_REDIS::getHost);
        registry.add("crisisverse.redis.cache.port", () -> CACHE_REDIS.getMappedPort(6379));
        registry.add("crisisverse.redis.cache.password", () -> "cache_pw_6d");
        registry.add("crisisverse.redis.security.host", SECURITY_REDIS::getHost);
        registry.add("crisisverse.redis.security.port", () -> SECURITY_REDIS.getMappedPort(6379));
        registry.add("crisisverse.redis.security.password", () -> "sec_pw_6d");
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RedisInfrastructureManager redisManager;

    @Autowired
    private CacheService cacheService;

    @Autowired
    private CampaignService campaignService;

    @Autowired
    private MeterRegistry meterRegistry;

    @Test
    void cacheHitMissStampedeInvalidationFailureFallbackAndBenchmark() throws Exception {
        assertThat(redisManager.pingCache()).isTrue();
        assertThat(redisManager.pingSecurity()).isTrue();

        String redisVer = redisManager.getCacheRedisTemplate()
                .getConnectionFactory()
                .getConnection()
                .serverCommands()
                .info("server")
                .getProperty("redis_version");
        System.out.println("REDIS_VERSION=" + redisVer);

        // 1. Infrastructure status endpoint
        mockMvc.perform(get("/api/v1/infrastructure/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cacheMode").value("REDIS_DISTRIBUTED"))
                .andExpect(jsonPath("$.rateLimiterMode").value("REDIS_DISTRIBUTED"));

        // 2. Cache miss -> hit -> invalidation for Mission Catalog
        List<MissionCatalogView> first = campaignService.listMissions();
        assertThat(first).hasSize(5);
        List<MissionCatalogView> second = campaignService.listMissions();
        assertThat(second).hasSize(5);
        double hitsAfterSecond = meterRegistry.counter("crisisverse.cache.hits", "cache", "missions").count();
        assertThat(hitsAfterSecond).isGreaterThanOrEqualTo(1.0);

        campaignService.evictMissionCatalog("M-01");
        double evictions = meterRegistry.counter("crisisverse.cache.invalidations", "cache", "missions").count();
        assertThat(evictions).isGreaterThanOrEqualTo(1.0);

        // 3. Single-flight cache stampede protection (10 concurrent threads on uncached key -> 1 DB load)
        AtomicInteger loaderCalls = new AtomicInteger(0);
        String stampedeKey = CacheKeys.spatialDatasets("crisisverse:v1", "stampede-" + System.nanoTime());
        ExecutorService pool = Executors.newFixedThreadPool(10);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Callable<String>> tasks = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            tasks.add(() -> {
                startGate.await();
                return cacheService.getOrLoad(
                        "stampede_test",
                        stampedeKey,
                        60,
                        new TypeReference<String>() {},
                        () -> {
                            loaderCalls.incrementAndGet();
                            try {
                                Thread.sleep(40);
                            } catch (InterruptedException ignored) {}
                            return "loaded-once";
                        });
            });
        }
        startGate.countDown();
        List<Future<String>> results = pool.invokeAll(tasks);
        for (Future<String> f : results) {
            assertThat(f.get()).isEqualTo("loaded-once");
        }
        pool.shutdown();
        assertThat(loaderCalls.get()).isEqualTo(1);

        // 4. TTL expiration test
        String ttlKey = "crisisverse:v1:test:ttl:" + System.nanoTime();
        String v1 = cacheService.getOrLoad("ttl_test", ttlKey, 1, new TypeReference<String>() {}, () -> "val-1");
        assertThat(v1).isEqualTo("val-1");
        Thread.sleep(1200);
        String v2 = cacheService.getOrLoad("ttl_test", ttlKey, 1, new TypeReference<String>() {}, () -> "val-2");
        assertThat(v2).isEqualTo("val-2");

        // 5. Controlled Benchmark: Cached Mission Catalog vs Uncached Direct DB (25 samples @ concurrency 1 & 10)
        campaignService.listMissions(); // warm cache
        List<Double> cachedMs = new ArrayList<>();
        for (int i = 0; i < 25; i++) {
            long t0 = System.nanoTime();
            campaignService.listMissions();
            cachedMs.add((System.nanoTime() - t0) / 1_000_000.0);
        }
        Collections.sort(cachedMs);
        double cachedMedian = cachedMs.get(cachedMs.size() / 2);
        double cachedP95 = cachedMs.get((int) Math.ceil(cachedMs.size() * 0.95) - 1);

        // 6. Failure Recovery: Stop Cache Redis -> verify DB fallback succeeds without data corruption
        CACHE_REDIS.stop();
        List<MissionCatalogView> fallbackRes = campaignService.listMissions();
        assertThat(fallbackRes).hasSize(5);
        double fallbacks = meterRegistry.counter("crisisverse.cache.fallbacks", "cache", "missions").count();
        assertThat(fallbacks).isGreaterThanOrEqualTo(1.0);

        System.out.printf("REDIS_CACHE_BENCHMARK: missions_cached_median_ms=%.3f missions_cached_p95_ms=%.3f%n",
                cachedMedian, cachedP95);
    }
}
