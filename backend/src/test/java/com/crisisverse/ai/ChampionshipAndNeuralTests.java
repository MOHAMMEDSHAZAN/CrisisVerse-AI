package com.crisisverse.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.ai.ChampionshipDtos.NeuralPredictRequest;
import com.crisisverse.ai.ChampionshipDtos.NeuralPredictResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
class ChampionshipAndNeuralTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerAndGetToken(String prefix) throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String body = """
                {
                  "username": "%s_%s",
                  "email": "%s_%s@example.test",
                  "displayName": "Arena Tester",
                  "password": "Phase7D_Test!123"
                }
                """.formatted(prefix, suffix, prefix, suffix);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void neuralPredictFallsBackExplicitlyWhenDisabled() {
        AiEngineProperties props = new AiEngineProperties(false, "http://localhost:8090", 250, 3, 15000);
        AiEngineClientService service = new AiEngineClientService(props, new ObjectMapper());
        List<Boolean> mask = new ArrayList<>();
        for (int i = 0; i < 79; i++) {
            mask.add(i == 0 || i == 78);
        }
        NeuralPredictResponse res = service.predictNeuralArena(
                new NeuralPredictRequest("maskable-ppo-v1", Map.of("disaster", List.of(0, 0, 0, 0, 0, 0, 0, 0)), mask),
                "corr-7d");
        assertTrue(res.fallbackUsed());
        assertFalse(res.isTrainedNeuralPrediction());
        assertEquals("NEURAL_MODEL_UNAVAILABLE", res.modelStatus());
        assertEquals(0, res.actionId());
    }

    @Test
    void championshipLifecyclePreventsDuplicateCompletionAndCrossAccountAccess() throws Exception {
        String tokenA = registerAndGetToken("champ_a");
        String tokenB = registerAndGetToken("champ_b");

        mockMvc.perform(get("/api/v1/ai/models")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].modelId").value("maskable-ppo-v1"))
                .andExpect(jsonPath("$[0].compatibleWith12NodeArena").value(true))
                .andExpect(jsonPath("$[0].compatibleWith36NodeCity").value(false));

        String createBody = """
                {
                  "scenarioId": "operation-rising-waters",
                  "difficultyLevel": 2,
                  "matchSeed": 3001,
                  "opponentType": "GREEDY_RESCUE",
                  "modelId": "greedy-rescue-v1",
                  "modelVersion": "1.0.0"
                }
                """;
        MvcResult created = mockMvc.perform(post("/api/v1/ai/championship/sessions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andReturn();
        JsonNode createdJson = objectMapper.readTree(created.getResponse().getContentAsString());
        String sessionId = createdJson.get("id").asText();

        String completeBody = """
                {
                  "humanScore": 820,
                  "aiScore": 790,
                  "winner": "HUMAN",
                  "mixedPolicy": false,
                  "replayPayload": "{\\"steps\\":10}"
                }
                """;

        // Cross-account completion must return 404
        mockMvc.perform(post("/api/v1/ai/championship/sessions/" + sessionId + "/complete")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(completeBody))
                .andExpect(status().isNotFound());

        // Owner completion succeeds
        mockMvc.perform(post("/api/v1/ai/championship/sessions/" + sessionId + "/complete")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(completeBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.verificationStatus").value("UNVERIFIED"))
                .andExpect(jsonPath("$.winner").value("HUMAN"));

        // Duplicate completion returns 409 Conflict
        mockMvc.perform(post("/api/v1/ai/championship/sessions/" + sessionId + "/complete")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(completeBody))
                .andExpect(status().isConflict());
    }
}
