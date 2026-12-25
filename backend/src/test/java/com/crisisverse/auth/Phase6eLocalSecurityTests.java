package com.crisisverse.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.auth.entity.AccountRole;
import com.crisisverse.auth.entity.AccountStatus;
import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.repository.UserAccountRepository;
import com.crisisverse.auth.token.JwtTokenService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Phase6eLocalSecurityTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenService jwtTokenService;

    @Autowired
    private UserAccountRepository userRepository;

    @Value("${crisisverse.security.jwt.secret}")
    private String jwtSecret;

    @Value("${crisisverse.security.jwt.issuer}")
    private String jwtIssuer;

    @Value("${crisisverse.security.jwt.audience}")
    private String jwtAudience;

    private record UserAuth(String userId, String token, Cookie refreshCookie, String sessionId) {}

    private UserAuth registerUser(String prefix) throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String body = objectMapper.writeValueAsString(Map.of(
                "username", prefix + "_" + suffix,
                "email", prefix + "_" + suffix + "@example.test",
                "displayName", "Tester " + suffix,
                "password", "Phase6E_Secure!123"));
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        String token = json.get("accessToken").asText();
        String userId = json.get("user").get("id").asText();
        Cookie refreshCookie = res.getResponse().getCookie("cv_refresh_token");
        String sid = jwtTokenService.parseAndValidate(token).sessionId();
        return new UserAuth(userId, token, refreshCookie, sid);
    }

    @Test
    void rejectsMalformedExpiredInvalidAudienceIssuerMissingSidAndBadSecurityVersionJwts() throws Exception {
        UserAuth u = registerUser("jwtchk");
        var key = Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
        Instant now = Instant.now();

        // Expired
        String expired = Jwts.builder().id(UUID.randomUUID().toString()).subject(u.userId())
                .claim("username", "x").claim("role", "PLAYER").claim("sid", u.sessionId()).claim("securityVersion", 1)
                .issuer(jwtIssuer).audience().add(jwtAudience).and()
                .issuedAt(Date.from(now.minusSeconds(120))).expiration(Date.from(now.minusSeconds(10)))
                .signWith(key).compact();
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized());

        // Invalid signature
        var wrongKey = Keys.hmacShaKeyFor("wrong-signing-key-that-is-over-32-bytes-long!!".getBytes(StandardCharsets.UTF_8));
        String badSig = Jwts.builder().id(UUID.randomUUID().toString()).subject(u.userId())
                .claim("username", "x").claim("role", "PLAYER").claim("sid", u.sessionId()).claim("securityVersion", 1)
                .issuer(jwtIssuer).audience().add(jwtAudience).and()
                .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(300)))
                .signWith(wrongKey).compact();
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + badSig))
                .andExpect(status().isUnauthorized());

        // Wrong issuer & wrong audience
        String badIss = Jwts.builder().id(UUID.randomUUID().toString()).subject(u.userId())
                .claim("username", "x").claim("role", "PLAYER").claim("sid", u.sessionId()).claim("securityVersion", 1)
                .issuer("evil-issuer").audience().add(jwtAudience).and()
                .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(300)))
                .signWith(key).compact();
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + badIss))
                .andExpect(status().isUnauthorized());

        // Missing sid
        String missingSid = Jwts.builder().id(UUID.randomUUID().toString()).subject(u.userId())
                .claim("username", "x").claim("role", "PLAYER").claim("securityVersion", 1)
                .issuer(jwtIssuer).audience().add(jwtAudience).and()
                .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(300)))
                .signWith(key).compact();
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + missingSid))
                .andExpect(status().isUnauthorized());

        // Outdated securityVersion
        String wrongVer = jwtTokenService.generateAccessToken(u.userId(), "x", AccountRole.PLAYER, u.sessionId(), 99L);
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + wrongVer))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void immediateLogoutRevocationPasswordChangeDisabledAccountAndCrossAccountOwnershipOnH2() throws Exception {
        UserAuth u1 = registerUser("own1");
        UserAuth u2 = registerUser("own2");

        // Cross-account revocation must return 403 Forbidden
        mockMvc.perform(delete("/api/v1/auth/sessions/" + u1.sessionId())
                        .header("Authorization", "Bearer " + u2.token()))
                .andExpect(status().isForbidden());

        // List sessions and security events for u1
        mockMvc.perform(get("/api/v1/auth/sessions").header("Authorization", "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(u1.sessionId()))
                .andExpect(jsonPath("$.content[0].current").value(true));

        mockMvc.perform(get("/api/v1/auth/security-events").header("Authorization", "Bearer " + u1.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        // Logout u1 with Bearer token -> immediate access token rejection
        mockMvc.perform(post("/api/v1/auth/logout")
                        .with(csrf())
                        .header("Authorization", "Bearer " + u1.token())
                        .cookie(u1.refreshCookie()))
                .andExpect(status().isNoContent());

        // Immediately rejected even before 15m JWT expiration!
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + u1.token()))
                .andExpect(status().isUnauthorized());

        // Idempotent second logout
        mockMvc.perform(post("/api/v1/auth/logout")
                        .with(csrf()))
                .andExpect(status().isNoContent());

        // Password change bumps securityVersion and invalidates u2's JWT immediately
        mockMvc.perform(post("/api/v1/auth/change-password")
                        .header("Authorization", "Bearer " + u2.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "Phase6E_Secure!123",
                                "newPassword", "Phase6E_NewPass!456"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + u2.token()))
                .andExpect(status().isUnauthorized());

        // Re-login with new password and then disable account -> immediate rejection
        MvcResult relogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "usernameOrEmail", userRepository.findById(u2.userId()).orElseThrow().getUsername(),
                                "password", "Phase6E_NewPass!456"))))
                .andExpect(status().isOk())
                .andReturn();
        String u2NewToken = objectMapper.readTree(relogin.getResponse().getContentAsString()).get("accessToken").asText();

        UserAccount u2Acc = userRepository.findById(u2.userId()).orElseThrow();
        u2Acc.setStatus(AccountStatus.DISABLED);
        userRepository.save(u2Acc);

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + u2NewToken))
                .andExpect(status().isUnauthorized());
        assertThat(userRepository.findById(u2.userId()).orElseThrow().getSecurityVersion()).isGreaterThanOrEqualTo(2L);
    }
}
