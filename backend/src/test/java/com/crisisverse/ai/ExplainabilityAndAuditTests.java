package com.crisisverse.ai;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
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
class ExplainabilityAndAuditTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerToken(String prefix) throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String body = """
                {
                  "username": "%s_%s",
                  "email": "%s_%s@example.test",
                  "displayName": "XAI Tester",
                  "password": "Phase7E_Test!123"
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
    void decisionExplanationPersistsOwnerScopedAuditAndFallsBackCleanly() throws Exception {
        String tokenA = registerToken("xai_a");
        String tokenB = registerToken("xai_b");

        String obsBody = """
                {
                  "schemaVersion": "1.0",
                  "missionId": "operation-rising-waters",
                  "tick": 10,
                  "seed": 3001,
                  "units": [{"id":"res-1","unitType":"RESCUE","status":"IDLE","x":10,"y":15,"fuelOrEnergy":0.9}],
                  "hazards": [{"id":"flood-1","disasterType":"FLOOD","severity":0.85,"x":15,"y":20,"civiliansAtRisk":18}],
                  "shelters": [{"id":"sh-1","availableCapacity":45,"x":5,"y":5}],
                  "validActionMask": [
                    {"actionId":"act-evac-1","actionType":"EVACUATE","unitId":"res-1","targetId":"flood-1","permitted":true},
                    {"actionId":"act-hold","actionType":"HOLD","unitId":"res-1","targetId":"res-1","permitted":true}
                  ]
                }
                """;

        mockMvc.perform(post("/api/v1/ai/explanations/decision")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(obsBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fallbackUsed").value(true))
                .andExpect(jsonPath("$.recommendationSource").value("JAVA_HEURISTIC_FALLBACK"));

        // Owner A sees 1 audit record
        mockMvc.perform(get("/api/v1/ai/explanations/history")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // Owner B sees 0 audit records (cross-account isolation)
        mockMvc.perform(get("/api/v1/ai/explanations/history")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/v1/ai/monitoring/summary")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pythonServiceReachable").value(false));
    }
}
