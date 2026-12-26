package com.crisisverse.multiplayer;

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
class Phase10MultiplayerTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerToken(String prefix) throws Exception {
        String s = UUID.randomUUID().toString().substring(0, 8);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s_%s","email":"%s_%s@example.com","displayName":"%s","password":"MpPass!12345"}
                                """.formatted(prefix, s, prefix, s, prefix)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    @Test
    void fullAuthoritativeMultiplayerLifecycleAndAntiCheat() throws Exception {
        String p1 = registerToken("mp1");
        String p2 = registerToken("mp2");

        mockMvc.perform(post("/api/v1/multiplayer/connection-ticket")
                        .header("Authorization", "Bearer " + p1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticket").exists());

        MvcResult createRes = mockMvc.perform(post("/api/v1/multiplayer/rooms")
                        .header("Authorization", "Bearer " + p1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"COOPERATIVE\",\"scenarioId\":\"bengaluru-ulsoor-monsoon\",\"maxPlayers\":4,\"isPrivate\":false}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.room.status").value("WAITING"))
                .andReturn();
        String roomId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("room").get("id").asText();

        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/join")
                        .header("Authorization", "Bearer " + p2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"MEDICAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.participants.length()").value(2));

        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/ready")
                        .header("Authorization", "Bearer " + p2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ready\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/start")
                        .header("Authorization", "Bearer " + p1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.room.status").value("IN_PROGRESS"));

        String cmdBody = """
                {"commandId":"cmd-1","expectedServerTick":0,"actionType":"DISPATCH","vehicleId":"v1","targetId":"t1","protocolVersion":"1.0"}
                """;
        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/commands")
                        .header("Authorization", "Bearer " + p2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cmdBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.room.serverTick").value(1))
                .andExpect(jsonPath("$.room.rescuedPopulation").value(12));

        // Stale serverTick must be rejected (409)
        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/commands")
                        .header("Authorization", "Bearer " + p1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commandId\":\"cmd-stale\",\"expectedServerTick\":0,\"actionType\":\"DISPATCH\"}"))
                .andExpect(status().isConflict());

        // Duplicate commandId must be rejected (409)
        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/commands")
                        .header("Authorization", "Bearer " + p1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commandId\":\"cmd-1\",\"expectedServerTick\":1,\"actionType\":\"DISPATCH\"}"))
                .andExpect(status().isConflict());

        // Complete match -> authoritative score + Elo update
        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/complete")
                        .header("Authorization", "Bearer " + p1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.rescuedPopulation").value(12));

        mockMvc.perform(get("/api/v1/multiplayer/leaderboards")
                        .header("Authorization", "Bearer " + p1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        MvcResult tRes = mockMvc.perform(post("/api/v1/multiplayer/tournaments")
                        .header("Authorization", "Bearer " + p1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Bengaluru Cup\",\"scenarioId\":\"bengaluru-ulsoor-monsoon\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String tId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/multiplayer/tournaments/" + tId + "/register")
                        .header("Authorization", "Bearer " + p1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registered").value(true));
    }
}
