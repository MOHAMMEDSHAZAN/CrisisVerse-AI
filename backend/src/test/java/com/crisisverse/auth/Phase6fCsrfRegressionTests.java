package com.crisisverse.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class Phase6fCsrfRegressionTests {

    @LocalServerPort
    private int port;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void manualCookieHeaderLogoutWithCsrfSucceedsAndRejectsInvalidCsrf() throws Exception {
        HttpClient client = HttpClient.newHttpClient();
        String base = "http://localhost:" + port;
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        HttpResponse<String> reg = client.send(
                HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/register"))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(Map.of(
                                "username", "csrf_" + suffix,
                                "email", "csrf_" + suffix + "@example.test",
                                "displayName", "CSRF Tester",
                                "password", "Phase6F_Csrf!123"))))
                        .build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(reg.statusCode()).isEqualTo(201);
        JsonNode regJson = objectMapper.readTree(reg.body());
        String token = regJson.get("accessToken").asText();
        List<String> regCookies = reg.headers().allValues("set-cookie");
        String refreshPair = regCookies.stream()
                .map(c -> c.split(";", 2)[0])
                .filter(c -> c.startsWith("cv_refresh_token="))
                .findFirst()
                .orElseThrow();

        HttpResponse<String> csrfRes = client.send(
                HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(csrfRes.statusCode()).isEqualTo(200);
        String csrfToken = objectMapper.readTree(csrfRes.body()).get("token").asText();
        String xsrfPair = csrfRes.headers().allValues("set-cookie").stream()
                .map(c -> c.split(";", 2)[0])
                .filter(c -> c.startsWith("XSRF-TOKEN="))
                .findFirst()
                .orElseThrow();

        // Missing CSRF must be 403
        HttpResponse<String> missingCsrf = client.send(
                HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/logout"))
                        .header("Authorization", "Bearer " + token)
                        .header("Cookie", refreshPair)
                        .POST(HttpRequest.BodyPublishers.noBody())
                        .build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(missingCsrf.statusCode()).isEqualTo(403);

        // Wrong CSRF must be 403
        HttpResponse<String> wrongCsrf = client.send(
                HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/logout"))
                        .header("Authorization", "Bearer " + token)
                        .header("X-XSRF-TOKEN", "wrong-token")
                        .header("Cookie", refreshPair + "; " + xsrfPair)
                        .POST(HttpRequest.BodyPublishers.noBody())
                        .build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(wrongCsrf.statusCode()).isEqualTo(403);

        // Valid CSRF must be 204
        HttpResponse<String> validLogout = client.send(
                HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/logout"))
                        .header("Authorization", "Bearer " + token)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .header("Cookie", refreshPair + "; " + xsrfPair)
                        .POST(HttpRequest.BodyPublishers.noBody())
                        .build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(validLogout.statusCode()).isEqualTo(204);

        // Revoked token must be 401
        HttpResponse<String> afterLogout = client.send(
                HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/me"))
                        .header("Authorization", "Bearer " + token)
                        .GET()
                        .build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(afterLogout.statusCode()).isEqualTo(401);
    }
}
