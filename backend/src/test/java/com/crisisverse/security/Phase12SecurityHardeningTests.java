package com.crisisverse.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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
class Phase12SecurityHardeningTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String register(String prefix) throws Exception {
        String s = UUID.randomUUID().toString().substring(0, 8);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s_%s","email":"%s_%s@example.com","displayName":"%s","password":"SecPass!12345"}
                                """.formatted(prefix, s, prefix, s, prefix)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void enforcesSecurityHeadersCrossAccountIsolationAndInputBounds() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "SAMEORIGIN"))
                .andExpect(header().exists("Content-Security-Policy"));

        String userA = register("secA");
        String userB = register("secB");

        // User A creates a multiplayer room; User B (non-owner) cannot start it
        MvcResult roomRes = mockMvc.perform(post("/api/v1/multiplayer/rooms")
                        .header("Authorization", "Bearer " + userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"COOPERATIVE\",\"isPrivate\":true}"))
                .andExpect(status().isCreated())
                .andReturn();
        String roomId = objectMapper.readTree(roomRes.getResponse().getContentAsString()).get("room").get("id").asText();

        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/start")
                        .header("Authorization", "Bearer " + userB))
                .andExpect(status().isForbidden());

        // User B without valid private invite code cannot join
        mockMvc.perform(post("/api/v1/multiplayer/rooms/" + roomId + "/join")
                        .header("Authorization", "Bearer " + userB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inviteCode\":\"INV-WRONG\"}"))
                .andExpect(status().isForbidden());

        // Out-of-bounds geospatial coordinate is rejected
        mockMvc.perform(post("/api/v1/geospatial/nearest-road")
                        .header("Authorization", "Bearer " + userA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lon\":0.0,\"lat\":0.0}"))
                .andExpect(status().isBadRequest());
    }
}
