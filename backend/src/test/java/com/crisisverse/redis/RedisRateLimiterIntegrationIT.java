package com.crisisverse.redis;

import static org.assertj.core.api.Assertions.assertThat;

import com.crisisverse.ratelimit.InMemoryRateLimiter;
import com.crisisverse.ratelimit.RateLimitPolicyRegistry;
import com.crisisverse.ratelimit.RateLimiter.RateLimitDecision;
import com.crisisverse.ratelimit.RateLimiter.RateLimitPolicy;
import com.crisisverse.ratelimit.RedisRateLimiter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * Component-level distributed rate-limit integration test against real Redis Testcontainers.
 * Constructs two independent RedisInfrastructureManager + RedisRateLimiter clients (Instance A & Instance B)
 * sharing one isolated Security Redis instance.
 */
@Testcontainers
class RedisRateLimiterIntegrationIT {

    @Container
    static final GenericContainer<?> SECURITY_REDIS = new GenericContainer<>(
            DockerImageName.parse("redis:7.4-alpine"))
            .withExposedPorts(6379)
            .withCommand("redis-server", "--requirepass", "sec_pw_6d", "--maxmemory", "64mb", "--maxmemory-policy", "noeviction");

    private RedisProperties buildProps(String host, int port) {
        return new RedisProperties(
                false, "localhost", 6379, "", false, 1500,
                true, host, port, "sec_pw_6d", false, 1500, true,
                "crisisverse:v1", 600, 1800, 600, 600, 60, 10, false);
    }

    @Test
    void crossInstanceAtomicRateLimitingAndSecurityFailClosed() throws Exception {
        String host = SECURITY_REDIS.getHost();
        int port = SECURITY_REDIS.getMappedPort(6379);

        RedisProperties propsA = buildProps(host, port);
        RedisProperties propsB = buildProps(host, port);
        RedisInfrastructureManager mgrA = new RedisInfrastructureManager(propsA);
        RedisInfrastructureManager mgrB = new RedisInfrastructureManager(propsB);

        try {
            assertThat(mgrA.pingSecurity()).isTrue();
            assertThat(mgrB.pingSecurity()).isTrue();

            RedisRateLimiter limiterA = new RedisRateLimiter(mgrA, propsA, new InMemoryRateLimiter(), Optional.empty());
            RedisRateLimiter limiterB = new RedisRateLimiter(mgrB, propsB, new InMemoryRateLimiter(), Optional.empty());

            // 1. Cross-instance shared bucket (capacity 4)
            RateLimitPolicy policy = new RateLimitPolicy("DIST_TEST", 4, 0.2, 60, true);
            assertThat(limiterA.checkAndConsume(policy, "u_shared").allowed()).isTrue();
            assertThat(limiterA.checkAndConsume(policy, "u_shared").allowed()).isTrue();
            assertThat(limiterB.checkAndConsume(policy, "u_shared").allowed()).isTrue();
            assertThat(limiterB.checkAndConsume(policy, "u_shared").allowed()).isTrue();

            RateLimitDecision rejected = limiterA.checkAndConsume(policy, "u_shared");
            assertThat(rejected.allowed()).isFalse();
            assertThat(rejected.retryAfterSeconds()).isGreaterThanOrEqualTo(1);
            assertThat(rejected.mode()).isEqualTo("REDIS_DISTRIBUTED");

            // 2. User & Endpoint isolation
            assertThat(limiterB.checkAndConsume(policy, "u_other").allowed()).isTrue();
            assertThat(limiterA.checkAndConsume(RateLimitPolicyRegistry.OPTI_ROUTE, "u_shared").allowed()).isTrue();

            // 3. Atomic Lua concurrency across Instance A + Instance B (20 threads vs capacity 5 -> exactly 5 allowed)
            RateLimitPolicy concPolicy = new RateLimitPolicy("CONC_TEST", 5, 0.01, 60, true);
            ExecutorService pool = Executors.newFixedThreadPool(20);
            CountDownLatch gate = new CountDownLatch(1);
            List<Callable<Boolean>> tasks = new ArrayList<>();
            for (int i = 0; i < 20; i++) {
                RedisRateLimiter target = (i % 2 == 0) ? limiterA : limiterB;
                tasks.add(() -> {
                    gate.await();
                    return target.checkAndConsume(concPolicy, "u_conc").allowed();
                });
            }
            gate.countDown();
            int allowedCount = 0;
            for (Future<Boolean> f : pool.invokeAll(tasks)) {
                if (f.get()) allowedCount++;
            }
            pool.shutdown();
            assertThat(allowedCount).isEqualTo(5);

            // 4. Latency benchmark (15 samples)
            List<Double> latenciesMs = new ArrayList<>();
            for (int i = 0; i < 15; i++) {
                long t0 = System.nanoTime();
                limiterA.checkAndConsume(RateLimitPolicyRegistry.API_GENERAL, "u_bench");
                latenciesMs.add((System.nanoTime() - t0) / 1_000_000.0);
            }
            Collections.sort(latenciesMs);
            System.out.printf("REDIS_RATELIMIT_BENCHMARK: median_ms=%.3f p95_ms=%.3f%n",
                    latenciesMs.get(latenciesMs.size() / 2),
                    latenciesMs.get((int) Math.ceil(latenciesMs.size() * 0.95) - 1));

            // 5. Security Redis outage -> fail-closed 503 behavior
            SECURITY_REDIS.stop();
            RateLimitDecision outage = limiterA.checkAndConsume(policy, "u_outage");
            assertThat(outage.allowed()).isFalse();
            assertThat(outage.dependencyUnavailable()).isTrue();
            assertThat(outage.mode()).isEqualTo("REDIS_UNAVAILABLE");
        } finally {
            mgrA.shutdown();
            mgrB.shutdown();
        }
    }
}
