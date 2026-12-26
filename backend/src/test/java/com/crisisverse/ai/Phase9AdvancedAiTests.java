package com.crisisverse.ai;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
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
class Phase9AdvancedAiTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerToken() throws Exception {
        String s = UUID.randomUUID().toString().substring(0, 8);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"p9_%s","email":"p9_%s@example.com","displayName":"Phase 9","password":"Phase9Pass!123"}
                                """.formatted(s, s)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    @Test
    void phase9GatewayEndpointsRequireAuthAndReturnFallbacks() throws Exception {
        mockMvc.perform(post("/api/v1/ai/gnn/recommend")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());

        String token = registerToken();

        mockMvc.perform(post("/api/v1/ai/gnn/recommend")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"datasetId\":\"bengaluru-indiranagar-v1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.compatibilityStatus").value("VARIABLE_GRAPH_COMPATIBLE"));

        mockMvc.perform(post("/api/v1/ai/marl/evaluate")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.invalidActionRate").value(0.0));

        mockMvc.perform(get("/api/v1/ai/forecasts/models")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        mockMvc.perform(post("/api/v1/ai/forecasts/predict")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"modelId\":\"temporal-gru-v1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.educationalDisclaimer").exists());

        mockMvc.perform(post("/api/v1/ai/command/plan")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"AI_ASSISTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.policySource").value("HEURISTIC_STRATEGIC_PLANNER_V1"));
    }
}
