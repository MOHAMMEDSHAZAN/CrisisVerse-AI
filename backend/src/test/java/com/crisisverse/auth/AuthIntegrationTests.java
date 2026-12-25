package com.crisisverse.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.auth.controller.AuthController;
import com.crisisverse.auth.entity.AccountRole;
import com.crisisverse.auth.entity.AccountStatus;
import com.crisisverse.auth.entity.RefreshToken;
import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.entity.AuthSessionStatus;
import com.crisisverse.auth.repository.AuthSessionRepository;
import com.crisisverse.auth.repository.RefreshTokenRepository;
import com.crisisverse.auth.repository.UserAccountRepository;
import com.crisisverse.auth.service.AuthService;
import com.crisisverse.auth.token.JwtTokenService;
import com.crisisverse.security.AuthRateLimitingFilter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserAccountRepository userRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private AuthSessionRepository sessionRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenService jwtTokenService;
    @Autowired private AuthRateLimitingFilter rateLimitingFilter;

    @BeforeEach
    void setUp() {
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
        rateLimitingFilter.resetForTest();
    }

    @Test
    void registerNormalizesEmailHashesPasswordAndPreventsAdminSelfAssignment() throws Exception {
        String payload = """
                {
                  "username": "responder01",
                  "email": "Responder01@Example.COM",
                  "displayName": "Responder One",
                  "password": "StrongPassword!2026",
                  "role": "ADMIN"
                }
                """;

        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("responder01@example.com"))
                .andExpect(jsonPath("$.user.role").value("PLAYER"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andExpect(cookie().exists(AuthController.REFRESH_COOKIE_NAME))
                .andExpect(cookie().httpOnly(AuthController.REFRESH_COOKIE_NAME, true))
                .andReturn();

        assertThat(res.getResponse().getContentAsString()).doesNotContain("StrongPassword!2026");

        UserAccount saved = userRepository.findByUsername("responder01").orElseThrow();
        assertThat(saved.getRole()).isEqualTo(AccountRole.PLAYER);
        assertThat(passwordEncoder.matches("StrongPassword!2026", saved.getPasswordHash())).isTrue();
    }

    @Test
    void rejectInvalidAndDuplicateRegistration() throws Exception {
        String valid = """
                {"username":"dupuser","email":"dup@example.com","displayName":"Dup","password":"Password123!"}
                """;
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(valid))
                .andExpect(status().isCreated());

        // Duplicate username
        String dupUsername = """
                {"username":"dupuser","email":"other@example.com","displayName":"Other","password":"Password123!"}
                """;
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(dupUsername))
                .andExpect(status().isConflict());

        // Duplicate normalized email
        String dupEmail = """
                {"username":"otheruser","email":"DUP@example.com","displayName":"Other","password":"Password123!"}
                """;
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(dupEmail))
                .andExpect(status().isConflict());

        // Invalid short password
        String badPwd = """
                {"username":"badpwd","email":"bad@example.com","displayName":"Bad","password":"123"}
                """;
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(badPwd))
                .andExpect(status().isBadRequest());
    }

    @Test
    void loginRejectsBadCredentialsAndDisabledAccounts() throws Exception {
        String reg = """
                {"username":"player2","email":"p2@example.com","displayName":"P2","password":"Password123!"}
                """;
        mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(reg))
                .andExpect(status().isCreated());

        // Wrong password
        String badLogin = """
                {"usernameOrEmail":"player2","password":"WrongPassword!"}
                """;
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(badLogin))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("INVALID_CREDENTIALS"));

        // Disable account
        UserAccount user = userRepository.findByUsername("player2").orElseThrow();
        user.setStatus(AccountStatus.DISABLED);
        userRepository.save(user);

        String goodLogin = """
                {"usernameOrEmail":"p2@example.com","password":"Password123!"}
                """;
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(goodLogin))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.title").value("ACCOUNT_DISABLED"));
    }

    @Test
    void jwtValidationAndRoleBasedAuthorization() throws Exception {
        String reg = """
                {"username":"player3","email":"p3@example.com","displayName":"P3","password":"Password123!"}
                """;
        MvcResult regRes = mockMvc.perform(
                        post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(reg))
                .andExpect(status().isCreated())
                .andReturn();
        String token = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .get("accessToken").asText();

        // Valid JWT -> /me succeeds, /admin/status forbidden (403)
        mockMvc.perform(get("/api/v1/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("player3"));

        mockMvc.perform(get("/api/v1/admin/status").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden());

        // Missing auth -> 401
        mockMvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());

        // Invalid signature JWT -> 401
        var wrongKey = Keys.hmacShaKeyFor("another-completely-different-32-byte-secret!".getBytes(StandardCharsets.UTF_8));
        String forged = Jwts.builder()
                .subject("fake-id")
                .claim("username", "hacker")
                .claim("role", "ADMIN")
                .issuer("crisisverse-backend")
                .audience().add("crisisverse-client").and()
                .expiration(Date.from(Instant.now().plusSeconds(60)))
                .signWith(wrongKey)
                .compact();
        mockMvc.perform(get("/api/v1/admin/status").header(HttpHeaders.AUTHORIZATION, "Bearer " + forged))
                .andExpect(status().isUnauthorized());

        // Expired JWT -> 401
        var testKey = Keys.hmacShaKeyFor("test-only-32-byte-signing-secret-key-2026!".getBytes(StandardCharsets.UTF_8));
        String expired = Jwts.builder()
                .subject("fake-id")
                .claim("username", "player3")
                .claim("role", "PLAYER")
                .issuer("crisisverse-backend")
                .audience().add("crisisverse-client").and()
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(testKey)
                .compact();
        mockMvc.perform(get("/api/v1/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + expired))
                .andExpect(status().isUnauthorized());

        // Promote to ADMIN in DB & verify ADMIN access
        UserAccount user = userRepository.findByUsername("player3").orElseThrow();
        String sid = sessionRepository.findByUserIdAndStatus(user.getId(), AuthSessionStatus.ACTIVE)
                .get(0)
                .getId();
        String adminToken = jwtTokenService.generateAccessToken(
                user.getId(), user.getUsername(), AccountRole.ADMIN, sid, user.getSecurityVersion());
        mockMvc.perform(get("/api/v1/admin/status").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ADMIN_ACCESS_GRANTED"));
    }

    @Test
    void refreshTokenRotationReuseDetectionAndLogout() throws Exception {
        String reg = """
                {"username":"rotator","email":"rot@example.com","displayName":"Rot","password":"Password123!"}
                """;
        MvcResult regRes = mockMvc.perform(
                        post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(reg))
                .andExpect(status().isCreated())
                .andReturn();
        Cookie cookie1 = regRes.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);
        assertThat(cookie1).isNotNull();

        // Missing CSRF on cookie-authenticated refresh -> 403
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie1))
                .andExpect(status().isForbidden());

        // Valid refresh rotation with CSRF
        MvcResult ref1 = mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie1).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();
        Cookie cookie2 = ref1.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);
        assertThat(cookie2).isNotNull();
        assertThat(cookie2.getValue()).isNotEqualTo(cookie1.getValue());

        // Reuse of old cookie1 -> detected & revokes family (so cookie2 also becomes invalid!)
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie1).with(csrf()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("REFRESH_TOKEN_REUSED"));

        mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie2).with(csrf()))
                .andExpect(status().isUnauthorized());

        // Login again, logout, and verify revoked token is rejected
        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usernameOrEmail\":\"rotator\",\"password\":\"Password123!\"}"))
                .andExpect(status().isOk())
                .andReturn();
        Cookie cookie3 = loginRes.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);

        mockMvc.perform(post("/api/v1/auth/logout").cookie(cookie3).with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie3).with(csrf()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void expiredRefreshTokenAndConcurrentRefreshHandling() throws Exception {
        String reg = """
                {"username":"concur","email":"con@example.com","displayName":"Con","password":"Password123!"}
                """;
        MvcResult regRes = mockMvc.perform(
                        post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(reg))
                .andExpect(status().isCreated())
                .andReturn();
        Cookie cookie = regRes.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);

        // Concurrent refresh race: only 1 should succeed with 200
        var pool = Executors.newFixedThreadPool(2);
        List<Callable<Integer>> tasks = List.of(
                () -> mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie).with(csrf()))
                        .andReturn().getResponse().getStatus(),
                () -> mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie).with(csrf()))
                        .andReturn().getResponse().getStatus());
        List<Future<Integer>> futures = pool.invokeAll(tasks);
        pool.shutdown();

        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : futures) statuses.add(f.get());
        assertThat(statuses).containsExactlyInAnyOrder(200, 401);

        // Expired refresh token test
        UserAccount user = userRepository.findByUsername("concur").orElseThrow();
        String rawExpired = "expired-refresh-token-value-123456";
        refreshTokenRepository.save(new RefreshToken(
                UUID.randomUUID().toString(),
                user.getId(),
                AuthService.sha256Hex(rawExpired),
                UUID.randomUUID().toString(),
                Instant.now().minusSeconds(7200),
                Instant.now().minusSeconds(60)));
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie(AuthController.REFRESH_COOKIE_NAME, rawExpired))
                        .with(csrf()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("REFRESH_TOKEN_EXPIRED"));
    }

    @Test
    void changePasswordRevokesTokensAndRejectsOldPassword() throws Exception {
        String reg = """
                {"username":"pwchanger","email":"pwc@example.com","displayName":"PWC","password":"OldPassword123!"}
                """;
        MvcResult regRes = mockMvc.perform(
                        post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(reg))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String accessToken = json.get("accessToken").asText();
        Cookie refreshCookie = regRes.getResponse().getCookie(AuthController.REFRESH_COOKIE_NAME);

        String changeReq = """
                {"currentPassword":"OldPassword123!","newPassword":"NewPassword456!"}
                """;
        mockMvc.perform(post("/api/v1/auth/change-password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(changeReq))
                .andExpect(status().isNoContent());

        // Old refresh token revoked
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(refreshCookie).with(csrf()))
                .andExpect(status().isUnauthorized());

        // Old password rejected
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usernameOrEmail\":\"pwchanger\",\"password\":\"OldPassword123!\"}"))
                .andExpect(status().isUnauthorized());

        // New password works
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usernameOrEmail\":\"pwchanger\",\"password\":\"NewPassword456!\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void rateLimitingBlocksExcessiveAuthRequests() throws Exception {
        rateLimitingFilter.setMaxRequestsPerMinuteForTest(3);
        String badLogin = """
                {"usernameOrEmail":"nobody","password":"Password123!"}
                """;
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(badLogin))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(badLogin))
                .andExpect(status().isTooManyRequests());
    }
}
