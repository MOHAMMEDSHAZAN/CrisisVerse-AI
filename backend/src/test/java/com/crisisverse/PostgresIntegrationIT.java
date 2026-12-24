package com.crisisverse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.migration.H2ToPostgresMigrator;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("integration-test")
@Testcontainers
class PostgresIntegrationIT {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("crisisverse_test")
            .withUsername("crisisverse_test")
            .withPassword("crisisverse_test_pw");

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String sampleSaveJson(int tick) {
        return """
                {
                  "version": 3,
                  "savedAtIso": "2026-12-24T12:00:00Z",
                  "gameState": {
                    "scenarioId": "operation-rising-waters",
                    "scenarioTitle": "Operation Rising Waters",
                    "phase": "ACTIVE",
                    "tickCount": %d,
                    "seed": 4201,
                    "units": [],
                    "hazards": [],
                    "shelters": [],
                    "metrics": {"elapsedSeconds": 15.0}
                  }
                }
                """.formatted(tick);
    }

    @Test
    void fullStackWorkflowAndConcurrencyOnRealPostgreSQL() throws Exception {
        assertThat(POSTGRES.isRunning()).isTrue();

        // Register & Login
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String regBody = objectMapper.writeValueAsString(Map.of(
                "username", "pg_" + suffix,
                "email", "pg_" + suffix + "@example.test",
                "displayName", "PG Commander",
                "password", "Phase6B_Postgres!123"));
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andReturn();
        String token = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("accessToken").asText();

        // Campaign & Profile
        mockMvc.perform(get("/api/v1/campaign/missions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5));

        mockMvc.perform(get("/api/v1/players/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.playerLevel").value(1));

        // Create Save & Test 4-Thread Concurrent Update on PostgreSQL
        String createSave = objectMapper.writeValueAsString(Map.of(
                "saveName", "PG Save 1",
                "slotType", "MANUAL",
                "slotKey", "pg-slot-1",
                "engineVersion", "4.0.0",
                "schemaVersion", 3,
                "payloadJson", sampleSaveJson(10)));
        MvcResult saveRes = mockMvc.perform(post("/api/v1/saves")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createSave))
                .andExpect(status().isCreated())
                .andReturn();
        String saveId = objectMapper.readTree(saveRes.getResponse().getContentAsString()).get("id").asText();

        int threads = 4;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Callable<Integer>> tasks = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            int tick = 30 + i;
            tasks.add(() -> {
                String upd = objectMapper.writeValueAsString(Map.of(
                        "saveName", "PG Upd " + tick,
                        "engineVersion", "4.0.0",
                        "schemaVersion", 3,
                        "payloadJson", sampleSaveJson(tick)));
                ready.countDown();
                start.await();
                return mockMvc.perform(put("/api/v1/saves/" + saveId)
                                .header("Authorization", "Bearer " + token)
                                .header("If-Match", "\"rev-1\"")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(upd))
                        .andReturn()
                        .getResponse()
                        .getStatus();
            });
        }
        List<Future<Integer>> futures = new ArrayList<>();
        for (Callable<Integer> t : tasks) futures.add(pool.submit(t));
        ready.await();
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : futures) statuses.add(f.get());
        pool.shutdown();

        assertThat(statuses.stream().filter(s -> s == 200).count()).isEqualTo(1L);
        assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(3L);

        // Storage usage & EXPLAIN check on PostgreSQL
        mockMvc.perform(get("/api/v1/storage/usage")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.manualSavesCount").value(1));

        try (Connection conn = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
                Statement st = conn.createStatement()) {
            var rs = st.executeQuery("EXPLAIN SELECT * FROM saved_games WHERE user_id = 'test' ORDER BY updated_at DESC");
            assertThat(rs.next()).isTrue();
        }
    }

    @Test
    void syntheticH2ToPostgresMigrationPreservesRowsAndChecksums() throws Exception {
        String h2Url = "jdbc:h2:mem:synth_src_" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1;MODE=PostgreSQL";
        Flyway.configure().dataSource(h2Url, "sa", "").locations("classpath:db/migration").load().migrate();

        // Populate synthetic disposable H2 data
        try (Connection h2 = DriverManager.getConnection(h2Url, "sa", "");
                Statement st = h2.createStatement()) {
            String uid = UUID.randomUUID().toString();
            String pid = UUID.randomUUID().toString();
            String sid = UUID.randomUUID().toString();
            st.execute("""
                    INSERT INTO user_accounts (id, username, email, display_name, password_hash, role, status, created_at, updated_at)
                    VALUES ('%s', 'synth_user', 'synth@example.test', 'Synth Player', '$2a$12$dummyhashvalue123456789012345678901234567890123456', 'PLAYER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                    """.formatted(uid));
            st.execute("""
                    INSERT INTO player_profiles (id, user_id, experience_points, player_level, preferred_difficulty, game_preferences_json, avatar_id, created_at, updated_at, version)
                    VALUES ('%s', '%s', 0, 1, 'INTERMEDIATE', '{}', 'avatar-responder', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)
                    """.formatted(pid, uid));
            st.execute("""
                    INSERT INTO saved_games (id, user_id, save_name, slot_type, slot_key, mission_id, scenario_seed, difficulty, game_mode, simulation_tick, engine_version, schema_version, current_revision, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at, updated_at, version)
                    VALUES ('%s', '%s', 'Synth Save', 'MANUAL', 'slot-synth', 'operation-rising-waters', 4201, 'STANDARD', 'CAMPAIGN', 10, '4.0.0', 3, 1, X'1f8b0800', 'GZIP', 4, 4, 'abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)
                    """.formatted(sid, uid));
        }

        // Migrate into a fresh isolated PostgreSQL database inside the container
        try (Connection admin = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
                Statement st = admin.createStatement()) {
            st.execute("CREATE DATABASE crisisverse_mig_target");
        }
        String targetPgUrl = POSTGRES.getJdbcUrl().replace("crisisverse_test", "crisisverse_mig_target");
        Flyway.configure()
                .dataSource(targetPgUrl, POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .load()
                .migrate();

        H2ToPostgresMigrator migrator = new H2ToPostgresMigrator();
        var dryReport = migrator.migrate(
                h2Url, "sa", "", targetPgUrl, POSTGRES.getUsername(), POSTGRES.getPassword(), true);
        assertThat(dryReport.dryRun()).isTrue();
        assertThat(dryReport.sourceRowCounts().get("user_accounts")).isEqualTo(1L);

        var liveReport = migrator.migrate(
                h2Url, "sa", "", targetPgUrl, POSTGRES.getUsername(), POSTGRES.getPassword(), false);
        assertThat(liveReport.verified()).isTrue();
        assertThat(liveReport.targetRowCounts().get("user_accounts")).isEqualTo(1L);
        assertThat(liveReport.targetRowCounts().get("saved_games")).isEqualTo(1L);
        assertThat(liveReport.verifiedPayloadHashes()).isEqualTo(1L);
    }
}
