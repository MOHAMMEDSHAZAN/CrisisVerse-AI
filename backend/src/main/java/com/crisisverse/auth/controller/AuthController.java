package com.crisisverse.auth.controller;

import com.crisisverse.auth.dto.AuthDtos;
import com.crisisverse.auth.service.AuthService;
import com.crisisverse.auth.token.AuthenticatedPrincipal;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    public static final String REFRESH_COOKIE_NAME = "cv_refresh_token";

    private final AuthService authService;
    private final boolean cookieSecure;
    private final String cookieSameSite;
    private final long refreshExpirationSec;

    public AuthController(
            AuthService authService,
            @Value("${crisisverse.security.cookie.secure}") boolean cookieSecure,
            @Value("${crisisverse.security.cookie.same-site}") String cookieSameSite,
            @Value("${crisisverse.security.jwt.refresh-expiration-sec}") long refreshExpirationSec) {
        this.authService = authService;
        this.cookieSecure = cookieSecure;
        this.cookieSameSite = cookieSameSite;
        this.refreshExpirationSec = refreshExpirationSec;
    }

    @GetMapping("/csrf")
    public ResponseEntity<Map<String, String>> csrf(CsrfToken csrfToken) {
        return ResponseEntity.ok(Map.of(
                "headerName", csrfToken.getHeaderName(),
                "token", csrfToken.getToken()));
    }

    @PostMapping("/register")
    public ResponseEntity<AuthDtos.AuthResponse> register(
            @Valid @RequestBody AuthDtos.RegisterRequest request,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent,
            HttpServletResponse response) {
        AuthService.AuthResult result = authService.register(request, userAgent);
        setRefreshCookie(response, result.rawRefreshToken(), refreshExpirationSec);
        return ResponseEntity.status(HttpStatus.CREATED).body(result.response());
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDtos.AuthResponse> login(
            @Valid @RequestBody AuthDtos.LoginRequest request,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent,
            HttpServletResponse response) {
        AuthService.AuthResult result = authService.login(request, userAgent);
        setRefreshCookie(response, result.rawRefreshToken(), refreshExpirationSec);
        return ResponseEntity.ok(result.response());
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthDtos.AuthResponse> refresh(
            @CookieValue(name = REFRESH_COOKIE_NAME, required = false) String refreshToken,
            HttpServletResponse response) {
        AuthService.AuthResult result = authService.refresh(refreshToken);
        setRefreshCookie(response, result.rawRefreshToken(), refreshExpirationSec);
        return ResponseEntity.ok(result.response());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = REFRESH_COOKIE_NAME, required = false) String refreshToken,
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorizationHeader,
            HttpServletResponse response) {
        authService.logout(refreshToken, authorizationHeader);
        setRefreshCookie(response, "", 0);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<AuthDtos.UserAccountView> me(
            @AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return ResponseEntity.ok(authService.getCurrentUser(principal.userId()));
    }

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody AuthDtos.ChangePasswordRequest request,
            HttpServletResponse response) {
        authService.changePassword(principal.userId(), request);
        setRefreshCookie(response, "", 0);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/sessions")
    public ResponseEntity<Page<AuthDtos.AuthSessionView>> listSessions(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.max(1, Math.min(size, 50));
        return ResponseEntity.ok(authService.listSessions(
                principal.userId(), principal.sessionId(), PageRequest.of(Math.max(0, page), safeSize)));
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<Void> revokeSession(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String sessionId) {
        authService.revokeSession(principal.userId(), sessionId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sessions/revoke-others")
    public ResponseEntity<AuthDtos.RevokeSessionsResponse> revokeOtherSessions(
            @AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return ResponseEntity.ok(authService.revokeOtherSessions(
                principal.userId(), principal.sessionId()));
    }

    @PostMapping("/sessions/revoke-all")
    public ResponseEntity<AuthDtos.RevokeSessionsResponse> revokeAllSessions(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            HttpServletResponse response) {
        AuthDtos.RevokeSessionsResponse res = authService.revokeAllSessions(principal.userId());
        setRefreshCookie(response, "", 0);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/security-events")
    public ResponseEntity<Page<AuthDtos.SecurityEventView>> securityEvents(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.max(1, Math.min(size, 50));
        return ResponseEntity.ok(authService.listSecurityEvents(
                principal.userId(), PageRequest.of(Math.max(0, page), safeSize)));
    }

    private void setRefreshCookie(HttpServletResponse response, String value, long maxAgeSec) {
        ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE_NAME, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/api/v1/auth")
                .maxAge(maxAgeSec)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
