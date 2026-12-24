package com.crisisverse.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ConcurrencyAndSecurityTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerToken(String prefix) throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String body = objectMapper.writeValueAsString(Map.of(
                "username", prefix + "_" + suffix,
                "email", prefix + "_" + suffix + "@example.test",
                "displayName", "Conc " + prefix,
                "password", "Phase5G_Pass!123"));
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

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
                    "seed": 1234,
                    "units": [],
                    "hazards": [],
                    "shelters": [],
                    "metrics": {"elapsedSeconds": 10.0}
                  }
                }
                """.formatted(tick);
    }

    @Test
    void securityHeadersArePresentOnApiResponses() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().exists("Content-Security-Policy"))
                .andExpect(header().exists("Permissions-Policy"));
    }

    @Test
    void simultaneousSaveUpdatesAllowOnlyOneWinnerWithIfMatch() throws Exception {
        String token = registerToken("conc_save");
        String createBody = objectMapper.writeValueAsString(Map.of(
                "saveName", "Concurrent Slot",
                "slotType", "MANUAL",
                "slotKey", "slot-conc",
                "engineVersion", "4.0.0",
                "schemaVersion", 3,
                "payloadJson", sampleSaveJson(10)));

        MvcResult createRes = mockMvc.perform(post("/api/v1/saves")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andReturn();
        String saveId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();

        int threads = 4;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Callable<Integer>> tasks = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            int tick = 20 + i;
            tasks.add(() -> {
                String upd = objectMapper.writeValueAsString(Map.of(
                        "saveName", "Update-" + tick,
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

        long okCount = statuses.stream().filter(s -> s == 200).count();
        long conflictCount = statuses.stream().filter(s -> s == 409).count();
        assertThat(okCount).isEqualTo(1L);
        assertThat(conflictCount).isEqualTo(threads - 1L);
    }

    @Test
    void concurrentDuplicateMissionCompletionAllowsOnlyOne() throws Exception {
        String token = registerToken("conc_miss");
        MvcResult createRes = mockMvc.perform(post("/api/v1/mission-sessions")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"missionId\":\"operation-rising-waters\",\"gameMode\":\"CAMPAIGN\",\"difficulty\":\"STANDARD\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String sessionId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/mission-sessions/" + sessionId + "/start")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        int threads = 4;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Callable<Integer>> tasks = new ArrayList<>();

        String completeBody = "{\"success\":true,\"civiliansRescued\":10,\"civiliansLost\":0,\"objectivesCompleted\":3,\"durationSeconds\":180,\"resourceEfficiency\":85,\"reportedScore\":2000}";
        for (int i = 0; i < threads; i++) {
            tasks.add(() -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/v1/mission-sessions/" + sessionId + "/complete")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(completeBody))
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

        long okCount = statuses.stream().filter(s -> s == 200).count();
        long conflictCount = statuses.stream().filter(s -> s == 409).count();
        assertThat(okCount).isEqualTo(1L);
        assertThat(conflictCount).isEqualTo(threads - 1L);
    }
}
