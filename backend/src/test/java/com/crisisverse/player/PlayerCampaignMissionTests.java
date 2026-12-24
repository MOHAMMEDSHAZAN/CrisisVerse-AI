package com.crisisverse.player;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.achievement.repository.PlayerAchievementRepository;
import com.crisisverse.achievement.repository.ProgressionEventRepository;
import com.crisisverse.auth.entity.AccountRole;
import com.crisisverse.auth.entity.AccountStatus;
import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.repository.UserAccountRepository;
import com.crisisverse.campaign.repository.PlayerCampaignProgressRepository;
import com.crisisverse.common.ApiException;
import com.crisisverse.mission.entity.MissionSession;
import com.crisisverse.mission.repository.MissionSessionRepository;
import com.crisisverse.player.repository.PlayerProfileRepository;
import com.crisisverse.player.service.PlayerProfileService;
import com.crisisverse.player.service.ProgressionService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PlayerCampaignMissionTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserAccountRepository userRepository;
    @Autowired private PlayerProfileRepository profileRepository;
    @Autowired private PlayerProfileService profileService;
    @Autowired private MissionSessionRepository sessionRepository;
    @Autowired private PlayerCampaignProgressRepository progressRepository;
    @Autowired private PlayerAchievementRepository playerAchievementRepository;
    @Autowired private ProgressionEventRepository progressionEventRepository;
    @Autowired private ProgressionService progressionService;

    @BeforeEach
    void cleanUserTables() {
        progressionEventRepository.deleteAll();
        playerAchievementRepository.deleteAll();
        sessionRepository.deleteAll();
        progressRepository.deleteAll();
        profileRepository.deleteAll();
        userRepository.deleteAll();
    }

    private record RegisteredUser(String userId, String token) {}

    private RegisteredUser registerUser(String username, String email) throws Exception {
        String body = String.format(
                "{\"username\":\"%s\",\"email\":\"%s\",\"displayName\":\"%s\",\"password\":\"Password123!\"}",
                username, email, username);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return new RegisteredUser(
                json.get("user").get("id").asText(),
                json.get("accessToken").asText());
    }

    @Test
    void automaticProfileCreationBackfillAndSafeUpdates() throws Exception {
        // Unauthorized profile access -> 401
        mockMvc.perform(get("/api/v1/players/me")).andExpect(status().isUnauthorized());

        // Registered user gets automatic profile
        RegisteredUser u1 = registerUser("profuser1", "prof1@example.com");
        mockMvc.perform(get("/api/v1/players/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("profuser1"))
                .andExpect(jsonPath("$.experiencePoints").value(0))
                .andExpect(jsonPath("$.playerLevel").value(1));

        // Update permitted fields + attempt protected XP manipulation (must be ignored)
        String updateBody = """
                {
                  "displayName": "Commander Alpha",
                  "preferredDifficulty": "ADVANCED",
                  "avatarId": "avatar-commander",
                  "gamePreferences": { "soundEnabled": false, "graphicsQuality": "HIGH", "showTooltips": false },
                  "experiencePoints": 99999,
                  "playerLevel": 99
                }
                """;
        mockMvc.perform(patch("/api/v1/players/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Commander Alpha"))
                .andExpect(jsonPath("$.preferredDifficulty").value("ADVANCED"))
                .andExpect(jsonPath("$.avatarId").value("avatar-commander"))
                .andExpect(jsonPath("$.experiencePoints").value(0))
                .andExpect(jsonPath("$.playerLevel").value(1));

        // Invalid avatar -> 400
        mockMvc.perform(patch("/api/v1/players/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"avatarId\":\"invalid-avatar\"}"))
                .andExpect(status().isBadRequest());

        // Backfill test for pre-existing Phase 5B account without profile
        String legacyId = UUID.randomUUID().toString();
        userRepository.save(new UserAccount(
                legacyId, "legacy5b", "legacy5b@example.com", "Legacy", "hash",
                AccountRole.PLAYER, AccountStatus.ACTIVE, Instant.now()));
        assertThat(profileRepository.existsByUserId(legacyId)).isFalse();
        profileService.createProfileIfMissing(legacyId);
        assertThat(profileRepository.existsByUserId(legacyId)).isTrue();
    }

    @Test
    void campaignCatalogAndPrerequisiteEnforcement() throws Exception {
        // Public catalog exposes all 5 missions
        mockMvc.perform(get("/api/v1/campaign/missions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5))
                .andExpect(jsonPath("$[0].missionCode").value("M-01"))
                .andExpect(jsonPath("$[4].missionCode").value("M-05"));

        RegisteredUser u = registerUser("campuser", "camp@example.com");

        // M-02 is locked initially in campaign progress
        mockMvc.perform(get("/api/v1/campaign/progress")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].locked").value(false))
                .andExpect(jsonPath("$[1].locked").value(true));

        // Attempting M-02 in CAMPAIGN mode before M-01 -> 403 PREREQUISITE_NOT_MET
        mockMvc.perform(post("/api/v1/mission-sessions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"missionId\":\"faultline-protocol\",\"gameMode\":\"CAMPAIGN\",\"difficulty\":\"HARD\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.title").value("PREREQUISITE_NOT_MET"));
    }

    @Test
    void missionSessionLifecycleCrossAccountIsolationAndConcurrency() throws Exception {
        RegisteredUser u1 = registerUser("sessuser1", "sess1@example.com");
        RegisteredUser u2 = registerUser("sessuser2", "sess2@example.com");

        // Empty statistics check (no division by zero)
        mockMvc.perform(get("/api/v1/players/me/statistics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAttempts").value(0))
                .andExpect(jsonPath("$.reportedSuccessRatePercent").value(0.0));

        // Create session for M-01
        MvcResult createRes = mockMvc.perform(post("/api/v1/mission-sessions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"missionId\":\"operation-rising-waters\",\"gameMode\":\"CAMPAIGN\",\"difficulty\":\"STANDARD\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("CREATED"))
                .andExpect(jsonPath("$.seed").isNumber())
                .andReturn();
        String sessionId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();

        // Cross-account access rejected (403)
        mockMvc.perform(get("/api/v1/mission-sessions/" + sessionId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u2.token()))
                .andExpect(status().isForbidden());

        // Invalid state transition: complete before start -> 409
        String completeBody = """
                {"success":true,"civiliansRescued":48,"civiliansLost":0,"objectivesCompleted":2,"durationSeconds":145.5,"resourceEfficiency":85,"reportedScore":4600}
                """;
        mockMvc.perform(post("/api/v1/mission-sessions/" + sessionId + "/complete")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(completeBody))
                .andExpect(status().isConflict());

        // Start session
        mockMvc.perform(post("/api/v1/mission-sessions/" + sessionId + "/start")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // Impossible outcome rejected (success=true with 5 casualties -> 400)
        String impossible = """
                {"success":true,"civiliansRescued":40,"civiliansLost":5,"objectivesCompleted":1,"durationSeconds":100,"resourceEfficiency":50,"reportedScore":2000}
                """;
        mockMvc.perform(post("/api/v1/mission-sessions/" + sessionId + "/complete")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(impossible))
                .andExpect(status().isBadRequest());

        // Concurrent completion race: only 1 succeeds (200), other gets 409
        var pool = Executors.newFixedThreadPool(2);
        List<Callable<Integer>> tasks = List.of(
                () -> mockMvc.perform(post("/api/v1/mission-sessions/" + sessionId + "/complete")
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(completeBody))
                        .andReturn().getResponse().getStatus(),
                () -> mockMvc.perform(post("/api/v1/mission-sessions/" + sessionId + "/complete")
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(completeBody))
                        .andReturn().getResponse().getStatus());
        List<Future<Integer>> futures = pool.invokeAll(tasks);
        pool.shutdown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : futures) statuses.add(f.get());
        assertThat(statuses).containsExactlyInAnyOrder(200, 409);

        // Verify unverified completion did NOT grant verified XP
        mockMvc.perform(get("/api/v1/players/me/statistics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedSubmissions").value(1))
                .andExpect(jsonPath("$.unverifiedCompletions").value(1))
                .andExpect(jsonPath("$.verifiedCompletions").value(0))
                .andExpect(jsonPath("$.experiencePoints").value(0));

        // Create & abandon second session, then check pagination on mission history
        MvcResult s2 = mockMvc.perform(post("/api/v1/mission-sessions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"missionId\":\"operation-rising-waters\",\"gameMode\":\"CAMPAIGN\",\"difficulty\":\"STANDARD\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String s2Id = objectMapper.readTree(s2.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/v1/mission-sessions/" + s2Id + "/abandon")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ABANDONED"));

        mockMvc.perform(get("/api/v1/players/me/mission-history?page=0&size=1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void progressionServiceRejectsUnverifiedAndDeduplicatesVerifiedRewards() throws Exception {
        RegisteredUser u = registerUser("proguser", "prog@example.com");

        MissionSession session = new MissionSession(
                UUID.randomUUID().toString(),
                u.userId(),
                "operation-rising-waters",
                "4.0.0",
                "4.0.0",
                123456L,
                "CAMPAIGN",
                "STANDARD",
                Instant.now());
        session.markStarted(Instant.now());
        session.submitOutcome(true, 48, 0, 2, 120.0, 85, 4500, null, Instant.now());
        sessionRepository.save(session);

        // Unverified session must be rejected
        assertThatThrownBy(() -> progressionService.awardVerifiedMissionProgression(session))
                .isInstanceOf(ApiException.class);

        // Trusted internal verified fixture
        session.markVerified(Instant.now());
        sessionRepository.save(session);
        progressionService.awardVerifiedMissionProgression(session);

        var prof1 = profileRepository.findByUserId(u.userId()).orElseThrow();
        int xpAfterFirst = prof1.getExperiencePoints();
        assertThat(xpAfterFirst).isGreaterThan(0);
        assertThat(prof1.getPlayerLevel()).isEqualTo(ProgressionService.calculateLevel(xpAfterFirst));
        assertThat(playerAchievementRepository.countByUserId(u.userId())).isEqualTo(3); // first-responder, flood-commander, resource-optimization-expert

        // Duplicate reward call is strictly idempotent
        progressionService.awardVerifiedMissionProgression(session);
        var prof2 = profileRepository.findByUserId(u.userId()).orElseThrow();
        assertThat(prof2.getExperiencePoints()).isEqualTo(xpAfterFirst);
    }
}
