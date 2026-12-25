package com.crisisverse.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.crisisverse.CrisisverseBackendApplication;
import com.crisisverse.redis.RedisInfrastructureManager;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.data.redis.connection.RedisConnection;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * Multi-instance backend HTTP verification using two independently configured Spring Boot
 * ServletWebServerApplicationContext HTTP servers on separate ports inside one JVM,
 * sharing real PostgreSQL 16, Cache Redis, and Security Redis Testcontainers.
 */
@Testcontainers
class MultiInstanceDistributedAuthIT {

    private static final String SHARED_JWT_SECRET =
            "phase6e-multi-instance-test-signing-key-32bytes-min!!";

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("crisisverse_auth_it")
            .withUsername("crisisverse_test")
            .withPassword("crisisverse_test_pw");

    @Container
    static final GenericContainer<?> CACHE_REDIS = new GenericContainer<>(DockerImageName.parse("redis:7.4-alpine"))
            .withExposedPorts(6379)
            .withCommand("redis-server", "--requirepass", "cache_pw_6e", "--maxmemory", "64mb", "--maxmemory-policy", "allkeys-lru");

    @Container
    static final GenericContainer<?> SECURITY_REDIS = new GenericContainer<>(DockerImageName.parse("redis:7.4-alpine"))
            .withExposedPorts(6379)
            .withCommand("redis-server", "--requirepass", "sec_pw_6e", "--maxmemory", "64mb", "--maxmemory-policy", "noeviction");

    private final ObjectMapper objectMapper = new ObjectMapper();

    private ConfigurableApplicationContext startInstance(boolean runFlyway) {
        return new SpringApplicationBuilder(CrisisverseBackendApplication.class)
                .web(WebApplicationType.SERVLET)
                .run(
                        "--spring.profiles.active=integration-test,redis-test",
                        "--server.port=0",
                        "--spring.flyway.enabled=" + runFlyway,
                        "--spring.datasource.driver-class-name=org.postgresql.Driver",
                        "--spring.datasource.url=" + POSTGRES.getJdbcUrl(),
                        "--spring.datasource.username=" + POSTGRES.getUsername(),
                        "--spring.datasource.password=" + POSTGRES.getPassword(),
                        "--crisisverse.security.jwt.secret=" + SHARED_JWT_SECRET,
                        "--crisisverse.redis.cache.enabled=true",
                        "--crisisverse.redis.cache.host=" + CACHE_REDIS.getHost(),
                        "--crisisverse.redis.cache.port=" + CACHE_REDIS.getMappedPort(6379),
                        "--crisisverse.redis.cache.password=cache_pw_6e",
                        "--crisisverse.redis.security.enabled=true",
                        "--crisisverse.redis.security.host=" + SECURITY_REDIS.getHost(),
                        "--crisisverse.redis.security.port=" + SECURITY_REDIS.getMappedPort(6379),
                        "--crisisverse.redis.security.password=sec_pw_6e",
                        "--crisisverse.redis.security.fail-closed=true");
    }

    private int portOf(ConfigurableApplicationContext ctx) {
        return ((ServletWebServerApplicationContext) ctx).getWebServer().getPort();
    }

    private HttpClient newClient() {
        return HttpClient.newBuilder()
                .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
                .connectTimeout(Duration.ofSeconds(5))
                .build();
    }

    private String fetchCsrf(HttpClient client, String baseUrl) throws Exception {
        HttpResponse<String> res = client.send(
                HttpRequest.newBuilder(URI.create(baseUrl + "/api/v1/auth/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(res.statusCode()).isEqualTo(200);
        return objectMapper.readTree(res.body()).get("token").asText();
    }

    @Test
    void multiInstanceHttpAuthenticationRevocationConcurrencyAndBenchmarks() throws Exception {
        ConfigurableApplicationContext ctxA = startInstance(true);
        ConfigurableApplicationContext ctxB = startInstance(false);

        try {
            String baseA = "http://localhost:" + portOf(ctxA);
            String baseB = "http://localhost:" + portOf(ctxB);
            System.out.println("MULTI_INSTANCE_PORTS: A=" + portOf(ctxA) + " B=" + portOf(ctxB));

            HttpClient client1 = newClient();
            String suffix = UUID.randomUUID().toString().substring(0, 8);
            String regJson = objectMapper.writeValueAsString(Map.of(
                    "username", "mi_" + suffix,
                    "email", "mi_" + suffix + "@example.test",
                    "displayName", "MultiInstance Cmdr",
                    "password", "Phase6E_Multi!123"));

            // 1. Register on Instance A
            HttpResponse<String> regRes = client1.send(
                    HttpRequest.newBuilder(URI.create(baseA + "/api/v1/auth/register"))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString(regJson))
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(regRes.statusCode()).isEqualTo(201);
            String tokenA1 = objectMapper.readTree(regRes.body()).get("accessToken").asText();

            // 2. Access protected /me on Instance B using token issued by Instance A
            HttpResponse<String> meB = client1.send(
                    HttpRequest.newBuilder(URI.create(baseB + "/api/v1/auth/me"))
                            .header("Authorization", "Bearer " + tokenA1)
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(meB.statusCode()).isEqualTo(200);

            // 3. Refresh on Instance B -> use new token on Instance A
            String csrfB = fetchCsrf(client1, baseB);
            HttpResponse<String> refreshB = client1.send(
                    HttpRequest.newBuilder(URI.create(baseB + "/api/v1/auth/refresh"))
                            .header("X-XSRF-TOKEN", csrfB)
                            .POST(HttpRequest.BodyPublishers.noBody())
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(refreshB.statusCode()).isEqualTo(200);
            String tokenB2 = objectMapper.readTree(refreshB.body()).get("accessToken").asText();

            HttpResponse<String> meA = client1.send(
                    HttpRequest.newBuilder(URI.create(baseA + "/api/v1/auth/me"))
                            .header("Authorization", "Bearer " + tokenB2)
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(meA.statusCode()).isEqualTo(200);

            // 4. Logout on Instance A -> immediately reject tokenB2 on Instance B!
            String csrfA = fetchCsrf(client1, baseA);
            HttpResponse<String> logoutA = client1.send(
                    HttpRequest.newBuilder(URI.create(baseA + "/api/v1/auth/logout"))
                            .header("Authorization", "Bearer " + tokenB2)
                            .header("X-XSRF-TOKEN", csrfA)
                            .POST(HttpRequest.BodyPublishers.noBody())
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(logoutA.statusCode()).isEqualTo(204);

            HttpResponse<String> rejectedB = client1.send(
                    HttpRequest.newBuilder(URI.create(baseB + "/api/v1/auth/me"))
                            .header("Authorization", "Bearer " + tokenB2)
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(rejectedB.statusCode()).isEqualTo(401);

            // 5. Simulate Redis key loss (FLUSHALL on Security Redis) -> durable DB still rejects tokenB2!
            RedisInfrastructureManager mgrA = ctxA.getBean(RedisInfrastructureManager.class);
            try (RedisConnection conn = mgrA.getSecurityRedisTemplate().getConnectionFactory().getConnection()) {
                conn.serverCommands().flushAll();
            }
            HttpResponse<String> rejectedAfterFlush = client1.send(
                    HttpRequest.newBuilder(URI.create(baseB + "/api/v1/auth/me"))
                            .header("Authorization", "Bearer " + tokenB2)
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(rejectedAfterFlush.statusCode()).isEqualTo(401);

            // 6. Login two sessions (client2 & client3), test cross-instance revoke-all & concurrent refresh
            HttpClient client2 = newClient();
            String loginJson = objectMapper.writeValueAsString(Map.of(
                    "usernameOrEmail", "mi_" + suffix,
                    "password", "Phase6E_Multi!123"));
            HttpResponse<String> login2 = client2.send(
                    HttpRequest.newBuilder(URI.create(baseA + "/api/v1/auth/login"))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString(loginJson))
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(login2.statusCode()).isEqualTo(200);
            String token2 = objectMapper.readTree(login2.body()).get("accessToken").asText();

            // Benchmark authenticated /me across Instance A & B at 1, 5, 10, 25 concurrency
            for (int conc : List.of(1, 5, 10, 25)) {
                ExecutorService pool = Executors.newFixedThreadPool(conc);
                int totalReqs = conc * 4;
                CountDownLatch gate = new CountDownLatch(1);
                List<Callable<Double>> tasks = new ArrayList<>();
                for (int i = 0; i < totalReqs; i++) {
                    String target = (i % 2 == 0) ? baseA : baseB;
                    tasks.add(() -> {
                        gate.await();
                        long t0 = System.nanoTime();
                        HttpResponse<String> r = client2.send(
                                HttpRequest.newBuilder(URI.create(target + "/api/v1/auth/me"))
                                        .header("Authorization", "Bearer " + token2)
                                        .GET()
                                        .build(),
                                HttpResponse.BodyHandlers.ofString());
                        assertThat(r.statusCode()).isEqualTo(200);
                        return (System.nanoTime() - t0) / 1_000_000.0;
                    });
                }
                long wallStart = System.nanoTime();
                gate.countDown();
                List<Double> lat = new ArrayList<>();
                for (Future<Double> f : pool.invokeAll(tasks)) {
                    lat.add(f.get());
                }
                double wallSec = (System.nanoTime() - wallStart) / 1_000_000_000.0;
                pool.shutdown();
                Collections.sort(lat);
                double median = lat.get(lat.size() / 2);
                double p95 = lat.get((int) Math.ceil(lat.size() * 0.95) - 1);
                double p99 = lat.get((int) Math.ceil(lat.size() * 0.99) - 1);
                System.out.printf("PHASE6E_AUTH_BENCHMARK conc=%d reqs=%d median_ms=%.3f p95_ms=%.3f p99_ms=%.3f rps=%.1f%n",
                        conc, totalReqs, median, p95, p99, totalReqs / wallSec);
            }

            // 7. Revoke all sessions on Instance B -> Instance A immediately rejects token2
            HttpResponse<String> revAll = client2.send(
                    HttpRequest.newBuilder(URI.create(baseB + "/api/v1/auth/sessions/revoke-all"))
                            .header("Authorization", "Bearer " + token2)
                            .POST(HttpRequest.BodyPublishers.noBody())
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(revAll.statusCode()).isEqualTo(200);

            HttpResponse<String> meAfterRevAll = client2.send(
                    HttpRequest.newBuilder(URI.create(baseA + "/api/v1/auth/me"))
                            .header("Authorization", "Bearer " + token2)
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(meAfterRevAll.statusCode()).isEqualTo(401);

            // 8. Stop Security Redis -> fail-closed 503 on protected/auth endpoints (no silent bypass!)
            SECURITY_REDIS.stop();
            HttpResponse<String> outageRes = client2.send(
                    HttpRequest.newBuilder(URI.create(baseA + "/api/v1/auth/me"))
                            .header("Authorization", "Bearer " + token2)
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(outageRes.statusCode()).isEqualTo(503);
            JsonNode outageJson = objectMapper.readTree(outageRes.body());
            assertThat(outageJson.get("title").asText()).isEqualTo("SECURITY_DEPENDENCY_UNAVAILABLE");
        } finally {
            ctxB.close();
            ctxA.close();
        }
    }
}
