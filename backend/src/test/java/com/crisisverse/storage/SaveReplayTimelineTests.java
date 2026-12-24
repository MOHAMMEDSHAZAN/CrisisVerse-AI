package com.crisisverse.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.common.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.zip.GZIPOutputStream;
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
class SaveReplayTimelineTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PersistencePayloadService payloadService;

    private String registerUser(String prefix) throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String body = objectMapper.writeValueAsString(Map.of(
                "username", prefix + "_" + suffix,
                "email", prefix + "_" + suffix + "@example.test",
                "displayName", "Test " + prefix,
                "password", "Phase5D_Pass!123"));
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String sampleSavePayloadJson(int tick, int version) {
        return """
                {
                  "version": %d,
                  "savedAtIso": "2026-12-24T12:00:00.000Z",
                  "gameState": {
                    "scenarioId": "operation-rising-waters",
                    "scenarioTitle": "Operation Rising Waters",
                    "phase": "ACTIVE",
                    "tickCount": %d,
                    "seed": 4201,
                    "difficulty": "STANDARD",
                    "gameMode": "CAMPAIGN",
                    "units": [{"id": "amb-1", "type": "AMBULANCE"}],
                    "hazards": [{"id": "flood-1", "severity": 0.6}],
                    "shelters": [{"id": "shelter-1", "capacity": 50}],
                    "fires": [],
                    "infrastructure": [],
                    "causalEvents": [],
                    "metrics": {
                      "elapsedSeconds": 45.5,
                      "civiliansRescued": 6,
                      "civiliansLost": 0
                    }
                  }
                }
                """.formatted(version, tick);
    }

    private String sampleReplayPayloadJson(int version, int checkpointCount) {
        StringBuilder cps = new StringBuilder();
        for (int i = 0; i < checkpointCount; i++) {
            if (i > 0) cps.append(",");
            int tick = i * 20;
            cps.append("""
                    {
                      "id": "snap-%d",
                      "label": "T+%d.0s (Tick %d)",
                      "tick": %d,
                      "timestampSec": %d.0,
                      "prngState": 123456789,
                      "checksum": "a1b2c3d4",
                      "commandLogLength": %d,
                      "isManual": %s,
                      "state": {
                        "scenarioId": "operation-rising-waters",
                        "tickCount": %d,
                        "metrics": {"elapsedSeconds": %d.0}
                      }
                    }
                    """.formatted(i + 1, tick / 4, tick, tick, tick / 4, i, i > 0 ? "true" : "false", tick, tick / 4));
        }

        return """
                {
                  "version": %d,
                  "recordingId": "rec-local-001",
                  "missionId": "operation-rising-waters",
                  "missionTitle": "Operation Rising Waters",
                  "seed": 4201,
                  "engineVersion": "4.0.0",
                  "initialSnapshot": {
                    "id": "snap-0",
                    "label": "Initial",
                    "tick": 0,
                    "timestampSec": 0.0,
                    "prngState": 987654321,
                    "checksum": "0000beef",
                    "commandLogLength": 0,
                    "state": {"scenarioId": "operation-rising-waters", "tickCount": 0}
                  },
                  "commands": [
                    {
                      "id": "cmd-1",
                      "tick": 10,
                      "timestampSec": 2.5,
                      "type": "DISPATCH_UNIT",
                      "payload": {"unitId": "amb-1"},
                      "actorId": "human-player",
                      "executionOrder": 1,
                      "valid": true
                    }
                  ],
                  "checkpoints": [%s],
                  "finalMetrics": {"elapsedSeconds": 120.0, "civiliansRescued": 12},
                  "createdAtIso": "2026-12-24T12:05:00.000Z"
                }
                """.formatted(version, cps.toString());
    }

    private String sampleTimelinePayloadJson(int branchTick) {
        return """
                {
                  "id": "branch-local-1",
                  "branchTick": %d,
                  "seed": 4201,
                  "commands": [
                    {
                      "id": "cmd-alt-1",
                      "tick": %d,
                      "timestampSec": 5.0,
                      "type": "DISPATCH_UNIT",
                      "payload": {"unitId": "res-1"},
                      "actorId": "human-player",
                      "executionOrder": 1,
                      "valid": true
                    }
                  ],
                  "checkpoints": []
                }
                """.formatted(branchTick, branchTick);
    }

    @Test
    void saveLifecycleVersioningConflictAndRestore() throws Exception {
        String token = registerUser("save_owner");
        String otherToken = registerUser("save_other");

        // Create manual save
        String createReq = objectMapper.writeValueAsString(Map.of(
                "saveName", "Flood Checkpoint 1",
                "slotType", "MANUAL",
                "slotKey", "slot-1",
                "engineVersion", "4.0.0",
                "schemaVersion", 3,
                "simulationChecksum", "deadbeef",
                "payloadJson", sampleSavePayloadJson(40, 3)));

        MvcResult createRes = mockMvc.perform(post("/api/v1/saves")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createReq))
                .andExpect(status().isCreated())
                .andExpect(header().string("ETag", "\"rev-1\""))
                .andExpect(jsonPath("$.currentRevision").value(1))
                .andExpect(jsonPath("$.simulationTick").value(40))
                .andReturn();
        String saveId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();

        // Cross-account access rejected
        mockMvc.perform(get("/api/v1/saves/" + saveId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isForbidden());

        // Update save with valid If-Match
        String updateReq = objectMapper.writeValueAsString(Map.of(
                "saveName", "Flood Checkpoint 2",
                "engineVersion", "4.0.0",
                "schemaVersion", 3,
                "payloadJson", sampleSavePayloadJson(85, 3)));

        mockMvc.perform(put("/api/v1/saves/" + saveId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "\"rev-1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateReq))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"rev-2\""))
                .andExpect(jsonPath("$.currentRevision").value(2))
                .andExpect(jsonPath("$.simulationTick").value(85));

        // Stale revision rejected with 409 Conflict
        mockMvc.perform(put("/api/v1/saves/" + saveId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "\"rev-1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateReq))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("REVISION_CONFLICT"));

        // List versions & restore rev-1 (creates rev-3 without rewriting history)
        MvcResult verRes = mockMvc.perform(get("/api/v1/saves/" + saveId + "/versions")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].revisionNumber").value(1))
                .andReturn();
        String v1Id = objectMapper.readTree(verRes.getResponse().getContentAsString()).get(0).get("id").asText();

        mockMvc.perform(post("/api/v1/saves/" + saveId + "/versions/" + v1Id + "/restore")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"rev-3\""))
                .andExpect(jsonPath("$.currentRevision").value(3))
                .andExpect(jsonPath("$.simulationTick").value(40));

        // Rename & Autosave upsert & Delete
        mockMvc.perform(patch("/api/v1/saves/" + saveId + "/metadata")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"saveName\":\"Renamed Save\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.saveName").value("Renamed Save"));

        String autosaveReq = objectMapper.writeValueAsString(Map.of(
                "saveName", "Autosave",
                "slotType", "AUTOSAVE",
                "slotKey", "autosave",
                "engineVersion", "4.0.0",
                "schemaVersion", 3,
                "payloadJson", sampleSavePayloadJson(120, 3)));
        mockMvc.perform(put("/api/v1/saves/autosave")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(autosaveReq))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slotType").value("AUTOSAVE"));

        mockMvc.perform(delete("/api/v1/saves/" + saveId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
    }

    @Test
    void replayCheckpointsTimelinesAndCascadeProtection() throws Exception {
        String token = registerUser("replay_owner");
        String otherToken = registerUser("replay_other");

        // Unauthenticated rejected
        mockMvc.perform(get("/api/v1/replays")).andExpect(status().isUnauthorized());

        // Unsupported version rejected
        String badVerReq = objectMapper.writeValueAsString(Map.of(
                "title", "Bad Replay",
                "payloadJson", sampleReplayPayloadJson(99, 1)));
        mockMvc.perform(post("/api/v1/replays")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badVerReq))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("UNSUPPORTED_REPLAY_VERSION"));

        // Valid replay upload with 2 checkpoints
        String replayReq = objectMapper.writeValueAsString(Map.of(
                "title", "Operation Rising Waters Run",
                "payloadJson", sampleReplayPayloadJson(1, 2)));
        MvcResult repRes = mockMvc.perform(post("/api/v1/replays")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(replayReq))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.verificationStatus").value("UNVERIFIED"))
                .andExpect(jsonPath("$.checkpointCount").value(2))
                .andReturn();
        String replayId = objectMapper.readTree(repRes.getResponse().getContentAsString()).get("id").asText();

        // Unverified replay must NOT grant XP
        mockMvc.perform(get("/api/v1/players/me/statistics")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.experiencePoints").value(0));

        // List and inspect checkpoint
        MvcResult cpListRes = mockMvc.perform(get("/api/v1/replays/" + replayId + "/checkpoints")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].checkpointType").value("INITIAL"))
                .andExpect(jsonPath("$[1].checkpointType").value("MANUAL"))
                .andReturn();
        String cp2Id = objectMapper.readTree(cpListRes.getResponse().getContentAsString()).get(1).get("id").asText();

        mockMvc.perform(get("/api/v1/replays/" + replayId + "/checkpoints/" + cp2Id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.snapshotJson", containsString("snap-2")));

        // Cross-account branch attempt rejected
        String tlReq = objectMapper.writeValueAsString(Map.of(
                "timelineName", "Alt Dispatch",
                "parentReplayId", replayId,
                "parentCheckpointId", cp2Id,
                "schemaVersion", 1,
                "engineVersion", "4.0.0",
                "reportedOriginalOutcomeJson", "{\"score\":1200}",
                "reportedAlternateOutcomeJson", "{\"score\":1650}",
                "comparisonMetricsJson", "{\"scoreDelta\":450}",
                "payloadJson", sampleTimelinePayloadJson(20)));
        mockMvc.perform(post("/api/v1/timelines")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tlReq))
                .andExpect(status().isForbidden());

        // Owner creates alternate timeline
        MvcResult tlRes = mockMvc.perform(post("/api/v1/timelines")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tlReq))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.verificationStatus").value("UNVERIFIED"))
                .andReturn();
        String tlId = objectMapper.readTree(tlRes.getResponse().getContentAsString()).get("id").asText();

        // Deleting parent replay while dependent timeline exists -> 409 Conflict
        mockMvc.perform(delete("/api/v1/replays/" + replayId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("DEPENDENT_TIMELINES_EXIST"));

        // Storage usage reflects stored bytes
        mockMvc.perform(get("/api/v1/storage/usage")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.replaysCount").value(1))
                .andExpect(jsonPath("$.timelinesCount").value(1))
                .andExpect(jsonPath("$.usedBytes").isNumber());

        // Delete timeline, then replay succeeds
        mockMvc.perform(delete("/api/v1/timelines/" + tlId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/v1/replays/" + replayId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
    }

    @Test
    void payloadValidationOversizeAndDecompressionBombProtection() throws Exception {
        String token = registerUser("quota_guard");

        // Oversized payload > 2 MiB rejected with 413
        String hugeState = "{\"scenarioId\":\"m1\",\"scenarioTitle\":\"M1\",\"phase\":\"ACTIVE\",\"tickCount\":1,"
                + "\"units\":[],\"hazards\":[],\"shelters\":[],\"metrics\":{\"elapsedSeconds\":1},\"pad\":\""
                + "x".repeat(2_150_000) + "\"}";
        String oversizedReq = objectMapper.writeValueAsString(Map.of(
                "saveName", "Huge Save",
                "slotType", "MANUAL",
                "slotKey", "slot-huge",
                "engineVersion", "4.0.0",
                "schemaVersion", 3,
                "payloadJson", hugeState));
        mockMvc.perform(post("/api/v1/saves")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(oversizedReq))
                .andExpect(status().isPayloadTooLarge());

        // Decompression bomb protection on PersistencePayloadService
        byte[] raw = ("{\"data\":\"" + "A".repeat(4096) + "\"}").getBytes(StandardCharsets.UTF_8);
        String hash = payloadService.sha256Hex(raw);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (GZIPOutputStream gzip = new GZIPOutputStream(baos)) {
            gzip.write(raw);
        }
        byte[] compressed = baos.toByteArray();

        assertThatThrownBy(() -> payloadService.decompressAndVerify(compressed, hash, 512))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("decompression limit");

        // Round-trip succeeds within limit
        String roundTrip = payloadService.decompressAndVerify(compressed, hash, 8192);
        JsonNode parsed = payloadService.parseStrict(roundTrip);
        assertThat(parsed.get("data").asText()).hasSize(4096);
    }
}
