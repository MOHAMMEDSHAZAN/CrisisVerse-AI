package com.crisisverse.optimization;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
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
class OptimizationApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerToken() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String body = objectMapper.writeValueAsString(Map.of(
                "username", "opt_" + suffix,
                "email", "opt_" + suffix + "@example.test",
                "displayName", "Opt Tester",
                "password", "Phase5E_Pass!123"));
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private Map<String, Object> sampleGraphPayload() {
        return Map.of(
                "version", "v1",
                "directed", false,
                "nodes", List.of(
                        Map.of("id", "N0", "x", 0.0, "y", 0.0, "flooded", false),
                        Map.of("id", "N1", "x", 100.0, "y", 0.0, "flooded", false),
                        Map.of("id", "N2", "x", 100.0, "y", 100.0, "flooded", false)),
                "edges", List.of(
                        Map.ofEntries(
                                Map.entry("id", "E1"), Map.entry("fromNodeId", "N0"), Map.entry("toNodeId", "N1"),
                                Map.entry("distance", 100.0), Map.entry("travelTime", 10.0), Map.entry("capacity", 20.0),
                                Map.entry("congestionMultiplier", 1.0), Map.entry("floodSeverity", 0.0),
                                Map.entry("structuralDamage", 0.0), Map.entry("closed", false),
                                Map.entry("allowedVehicles", List.of())),
                        Map.ofEntries(
                                Map.entry("id", "E2"), Map.entry("fromNodeId", "N1"), Map.entry("toNodeId", "N2"),
                                Map.entry("distance", 100.0), Map.entry("travelTime", 10.0), Map.entry("capacity", 20.0),
                                Map.entry("congestionMultiplier", 1.0), Map.entry("floodSeverity", 0.0),
                                Map.entry("structuralDamage", 0.0), Map.entry("closed", false),
                                Map.entry("allowedVehicles", List.of()))));
    }

    @Test
    void optimizationEndpointsRequireAuthAndExecuteCorrectly() throws Exception {
        mockMvc.perform(get("/api/v1/optimization/algorithms")).andExpect(status().isUnauthorized());

        String token = registerToken();

        mockMvc.perform(get("/api/v1/optimization/algorithms")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(10));

        // Route compare
        String compareBody = objectMapper.writeValueAsString(Map.of(
                "graph", sampleGraphPayload(),
                "sourceNodeId", "N0",
                "targetNodeId", "N2",
                "vehicleType", "AMBULANCE"));
        mockMvc.perform(post("/api/v1/optimization/route/compare")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(compareBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PARITY_VERIFIED"))
                .andExpect(jsonPath("$.result.equalOptimalCost").value(true));

        // Stale graph version -> 409
        String staleRoute = objectMapper.writeValueAsString(Map.of(
                "graph", sampleGraphPayload(),
                "expectedGraphVersion", "v0",
                "sourceNodeId", "N0",
                "targetNodeId", "N2",
                "algorithm", "ASTAR"));
        mockMvc.perform(post("/api/v1/optimization/route")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(staleRoute))
                .andExpect(status().isConflict());

        // Hungarian assignment + greedy comparison
        String assignBody = objectMapper.writeValueAsString(Map.of(
                "vehicleIds", List.of("V1", "V2"),
                "taskIds", List.of("T1", "T2"),
                "costMatrix", List.of(List.of(1.0, 100.0), List.of(2.0, 100.0)),
                "includeGreedyComparison", true));
        mockMvc.perform(post("/api/v1/optimization/assign")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(assignBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPTIMAL_COMPLETE"))
                .andExpect(jsonPath("$.result.hungarian.totalCost").value(101.0));

        // Evacuation flow
        String flowBody = objectMapper.writeValueAsString(Map.of(
                "nodeIds", List.of("S", "A", "T"),
                "edges", List.of(
                        Map.of("id", "f1", "from", "S", "to", "A", "capacity", 15),
                        Map.of("id", "f2", "from", "A", "to", "T", "capacity", 10)),
                "sourceNode", "S",
                "sinkNode", "T",
                "totalDemand", 15));
        mockMvc.perform(post("/api/v1/optimization/evacuation-flow")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(flowBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.maxFlow").value(10));

        // Knapsack supplies
        String supplyBody = objectMapper.writeValueAsString(Map.of(
                "packages", List.of(
                        Map.of("id", "s1", "name", "Water", "weight", 4, "utilityValue", 10),
                        Map.of("id", "s2", "name", "Med", "weight", 6, "utilityValue", 18)),
                "capacity", 6,
                "includeGreedyComparison", true));
        mockMvc.perform(post("/api/v1/optimization/supplies")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(supplyBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.dynamicProgramming.totalUtilityValue").value(18));

        // Recommendations
        String recBody = objectMapper.writeValueAsString(Map.of(
                "graph", sampleGraphPayload(),
                "originNodeId", "N0",
                "targetNodeId", "N2",
                "vehicleType", "AMBULANCE",
                "facilityNodeIds", List.of("N2")));
        mockMvc.perform(post("/api/v1/optimization/recommendations")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(recBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.recommendations.length()").value(1));
    }
}
