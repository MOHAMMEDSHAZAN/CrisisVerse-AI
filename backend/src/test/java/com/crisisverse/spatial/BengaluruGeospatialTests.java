package com.crisisverse.spatial;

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
class BengaluruGeospatialTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerAndLogin() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String reg = """
                {"username":"geo_%s","email":"geo_%s@example.com","displayName":"Geo Tester","password":"GeoPass!12345"}
                """.formatted(suffix, suffix);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reg))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    @Test
    void servesBengaluruDatasetAndComputesRoutingAndOptimization() throws Exception {
        mockMvc.perform(get("/api/v1/geospatial/datasets"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].datasetId").value("bengaluru-indiranagar-v1"))
                .andExpect(jsonPath("$[0].license").value("ODbL-1.0"))
                .andExpect(jsonPath("$[0].nodeCount").value(42))
                .andExpect(jsonPath("$[0].edgeCount").value(71))
                .andExpect(jsonPath("$[0].buildingCount").value(56));

        mockMvc.perform(get("/api/v1/geospatial/datasets/bengaluru-indiranagar-v1/buildings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].osmId").exists());

        String token = registerAndLogin();

        mockMvc.perform(post("/api/v1/geospatial/nearest-road")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lon\":77.6365,\"lat\":12.9790}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodeId").exists());

        String routeBody = """
                {
                  "datasetId": "bengaluru-indiranagar-v1",
                  "graphVersion": "blr-graph-v1",
                  "sourceNodeId": "blr-n-0",
                  "targetNodeId": "blr-n-41",
                  "vehicleType": "AMBULANCE",
                  "closedSegmentIds": ["blr-seg-0"]
                }
                """;
        mockMvc.perform(post("/api/v1/geospatial/routing/shortest-path")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(routeBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dijkstra.reachable").value(true))
                .andExpect(jsonPath("$.aStar.reachable").value(true))
                .andExpect(jsonPath("$.bidirectionalAStar.reachable").value(true));

        String staleRouteBody = """
                {
                  "datasetId": "bengaluru-indiranagar-v1",
                  "graphVersion": "stale-v0",
                  "sourceNodeId": "blr-n-0",
                  "targetNodeId": "blr-n-41"
                }
                """;
        mockMvc.perform(post("/api/v1/geospatial/routing/shortest-path")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(staleRouteBody))
                .andExpect(status().isConflict());

        String dispatchBody = """
                {
                  "datasetId": "bengaluru-indiranagar-v1",
                  "graphVersion": "blr-graph-v1",
                  "vehicles": [
                    {"vehicleId": "v1", "nodeId": "blr-n-4", "vehicleType": "AMBULANCE"},
                    {"vehicleId": "v2", "nodeId": "blr-n-15", "vehicleType": "FIRE_TRUCK"}
                  ],
                  "tasks": [
                    {"taskId": "t1", "nodeId": "blr-n-24", "priority": "CRITICAL", "civilianDemand": 20, "hazardSeverity": 0.9, "requiredVehicleType": "AMBULANCE"},
                    {"taskId": "t2", "nodeId": "blr-n-25", "priority": "HIGH", "civilianDemand": 15, "hazardSeverity": 0.7, "requiredVehicleType": "FIRE_TRUCK"}
                  ]
                }
                """;
        mockMvc.perform(post("/api/v1/geospatial/optimization/dispatch")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(dispatchBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hungarian.assignments.length()").value(2));

        String evacBody = """
                {
                  "datasetId": "bengaluru-indiranagar-v1",
                  "sourceNodeIds": ["blr-n-15", "blr-n-25"],
                  "sourceDemands": [50, 40],
                  "shelterNodeIds": ["blr-n-22", "blr-n-4"],
                  "shelterCapacities": [100, 100]
                }
                """;
        mockMvc.perform(post("/api/v1/geospatial/optimization/evacuation")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(evacBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maxFlow").value(90));
    }
}
