package com.crisisverse.auth.service;

import com.crisisverse.auth.dto.AuthDtos;
import com.crisisverse.auth.entity.AccountRole;
import com.crisisverse.auth.entity.AccountStatus;
import com.crisisverse.auth.entity.AuthSession;
import com.crisisverse.auth.entity.AuthSessionStatus;
import com.crisisverse.auth.entity.RefreshToken;
import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.repository.AuthSessionRepository;
import com.crisisverse.auth.repository.RefreshTokenRepository;
import com.crisisverse.auth.repository.UserAccountRepository;
import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.auth.token.JwtTokenService;
import com.crisisverse.common.ApiException;
import com.crisisverse.player.service.PlayerProfileService;
import io.jsonwebtoken.JwtException;
import io.micrometer.core.instrument.MeterRegistry;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserAccountRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AuthSessionRepository sessionRepository;
    private final PlayerProfileService playerProfileService;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final DistributedRevocationService revocationService;
    private final SecurityEventService securityEventService;
    private final MeterRegistry meterRegistry;
    private final long refreshExpirationSec;

    public AuthService(
            UserAccountRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            AuthSessionRepository sessionRepository,
            PlayerProfileService playerProfileService,
            PasswordEncoder passwordEncoder,
            JwtTokenService jwtTokenService,
            DistributedRevocationService revocationService,
            SecurityEventService securityEventService,
            Optional<MeterRegistry> meterRegistry,
            @Value("${crisisverse.security.jwt.refresh-expiration-sec}") long refreshExpirationSec) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.sessionRepository = sessionRepository;
        this.playerProfileService = playerProfileService;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
        this.revocationService = revocationService;
        this.securityEventService = securityEventService;
        this.meterRegistry = meterRegistry.orElse(null);
        this.refreshExpirationSec = refreshExpirationSec;
    }

    public record AuthResult(AuthDtos.AuthResponse response, String rawRefreshToken) {}

    @Transactional
    public AuthResult register(AuthDtos.RegisterRequest req) {
        return register(req, null);
    }

    @Transactional
    public AuthResult register(AuthDtos.RegisterRequest req, String userAgent) {
        validateBcryptPasswordLength(req.password());

        String normalizedUsername = req.username().trim();
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByUsername(normalizedUsername)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_USERNAME", "Username is already taken.");
        }
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_EMAIL", "Email is already registered.");
        }

        Instant now = Instant.now();
        UserAccount user = new UserAccount(
                UUID.randomUUID().toString(),
                normalizedUsername,
                normalizedEmail,
                req.displayName().trim(),
                passwordEncoder.encode(req.password()),
                AccountRole.PLAYER,
                AccountStatus.ACTIVE,
                now);
        userRepository.save(user);
        playerProfileService.createProfileIfMissing(user.getId());

        String familyId = UUID.randomUUID().toString();
        AuthSession session = createSession(user.getId(), familyId, userAgent, now);
        securityEventService.recordEvent(user.getId(), session.getId(), "SESSION_CREATED", "SUCCESS", "Account registered");
        return issueTokens(user, session, now);
    }

    @Transactional
    public AuthResult login(AuthDtos.LoginRequest req) {
        return login(req, null);
    }

    @Transactional
    public AuthResult login(AuthDtos.LoginRequest req, String userAgent) {
        validateBcryptPasswordLength(req.password());

        String input = req.usernameOrEmail().trim();
        String normalizedEmail = input.toLowerCase(Locale.ROOT);

        UserAccount user = userRepository.findByUsername(input)
                .or(() -> userRepository.findByEmail(normalizedEmail))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid username or password."));

        if (user.getStatus() == AccountStatus.DISABLED) {
            securityEventService.recordEventInNewTx(user.getId(), null, "LOGIN_FAILURE", "REJECTED", "Account disabled");
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Account is disabled.");
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            securityEventService.recordEventInNewTx(user.getId(), null, "LOGIN_FAILURE", "REJECTED", "Invalid password");
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid username or password.");
        }

        Instant now = Instant.now();
        String familyId = UUID.randomUUID().toString();
        AuthSession session = createSession(user.getId(), familyId, userAgent, now);
        securityEventService.recordEvent(user.getId(), session.getId(), "LOGIN_SUCCESS", "SUCCESS", session.getDeviceLabel());
        return issueTokens(user, session, now);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResult refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "MISSING_REFRESH_TOKEN", "Refresh token is required.");
        }

        Instant now = Instant.now();
        String hash = sha256Hex(rawRefreshToken);

        RefreshToken existing = refreshTokenRepository.findByTokenHashForUpdate(hash)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Invalid refresh token."));

        AuthSession session = sessionRepository.findByFamilyIdForUpdate(existing.getFamilyId()).orElse(null);

        if (existing.isRevoked()) {
            // Reuse detected: revoke the entire token family and mark session compromised immediately
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            if (session != null) {
                session.revoke(AuthSessionStatus.COMPROMISED, "REFRESH_TOKEN_REUSED", now);
                sessionRepository.save(session);
                revocationService.markSessionRevokedAfterCommit(
                        session.getId(), session.getExpiresAt(), "REFRESH_TOKEN_REUSED");
            }
            if (meterRegistry != null) {
                meterRegistry.counter("crisisverse.auth.refresh_reuse.detected").increment();
            }
            securityEventService.recordEventInNewTx(
                    existing.getUserId(),
                    session != null ? session.getId() : null,
                    "REFRESH_TOKEN_REUSED",
                    "COMPROMISED",
                    "Refresh token family revoked");
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_REUSED", "Refresh token has already been used or revoked.");
        }

        if (existing.isExpired(now)) {
            existing.revoke(now, null);
            refreshTokenRepository.save(existing);
            if (session != null && session.getStatus() == AuthSessionStatus.ACTIVE) {
                session.revoke(AuthSessionStatus.EXPIRED, "REFRESH_TOKEN_EXPIRED", now);
                sessionRepository.save(session);
            }
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED", "Refresh token has expired.");
        }

        if (session == null || !session.isActiveAt(now)) {
            existing.revoke(now, null);
            refreshTokenRepository.save(existing);
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "SESSION_REVOKED", "Authentication session is no longer active.");
        }

        UserAccount user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "Account not found."));

        if (user.getStatus() == AccountStatus.DISABLED) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            session.revoke(AuthSessionStatus.REVOKED, "ACCOUNT_DISABLED", now);
            sessionRepository.save(session);
            revocationService.markSessionRevokedAfterCommit(
                    session.getId(), session.getExpiresAt(), "ACCOUNT_DISABLED");
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Account is disabled.");
        }

        session.touch(now, now.plusSeconds(refreshExpirationSec));
        sessionRepository.save(session);

        AuthResult next = issueTokens(user, session, now);
        existing.revoke(now, sha256Hex(next.rawRefreshToken()));
        refreshTokenRepository.save(existing);
        return next;
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        logout(rawRefreshToken, null);
    }

    @Transactional
    public void logout(String rawRefreshToken, String authorizationHeader) {
        Instant now = Instant.now();
        String sessionId = null;
        String userId = null;

        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            RefreshToken rt = refreshTokenRepository.findByTokenHashForUpdate(sha256Hex(rawRefreshToken))
                    .orElse(null);
            if (rt != null) {
                userId = rt.getUserId();
                if (!rt.isRevoked()) {
                    rt.revoke(now, null);
                    refreshTokenRepository.save(rt);
                }
                refreshTokenRepository.revokeFamily(rt.getFamilyId(), now);
                AuthSession session = sessionRepository.findByFamilyIdForUpdate(rt.getFamilyId()).orElse(null);
                if (session != null) {
                    sessionId = session.getId();
                    if (session.getStatus() == AuthSessionStatus.ACTIVE) {
                        session.revoke(AuthSessionStatus.REVOKED, "USER_LOGOUT", now);
                        sessionRepository.save(session);
                    }
                    revocationService.markSessionRevokedAfterCommit(
                            session.getId(), session.getExpiresAt(), "USER_LOGOUT");
                }
            }
        }

        if (authorizationHeader != null && authorizationHeader.startsWith("Bearer ")) {
            try {
                AuthenticatedPrincipal principal = jwtTokenService.parseAndValidate(authorizationHeader.substring(7));
                userId = principal.userId();
                if (sessionId == null) {
                    sessionId = principal.sessionId();
                }
                revocationService.revokeAccessToken(
                        principal.jti(), principal.sessionId(), principal.userId(), "USER_LOGOUT", principal.expiresAt());
                if (principal.sessionId() != null) {
                    AuthSession s = sessionRepository.findByIdForUpdate(principal.sessionId()).orElse(null);
                    if (s != null && s.getStatus() == AuthSessionStatus.ACTIVE) {
                        s.revoke(AuthSessionStatus.REVOKED, "USER_LOGOUT", now);
                        sessionRepository.save(s);
                        refreshTokenRepository.revokeFamily(s.getFamilyId(), now);
                        revocationService.markSessionRevokedAfterCommit(
                                s.getId(), s.getExpiresAt(), "USER_LOGOUT");
                    }
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // Logout remains idempotent even if the bearer token is already expired or malformed
            }
        }

        if (userId != null) {
            if (meterRegistry != null) {
                meterRegistry.counter("crisisverse.auth.sessions.revoked", "reason", "logout").increment();
            }
            securityEventService.recordEvent(userId, sessionId, "SESSION_REVOKED", "SUCCESS", "User logout");
        }
    }

    @Transactional(readOnly = true)
    public AuthDtos.UserAccountView getCurrentUser(String userId) {
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Account not found."));
        return toView(user);
    }

    @Transactional
    public void changePassword(String userId, AuthDtos.ChangePasswordRequest req) {
        validateBcryptPasswordLength(req.newPassword());

        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Account not found."));

        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            securityEventService.recordEventInNewTx(
                    userId, null, "PASSWORD_CHANGE_FAILED", "REJECTED", "Current password mismatch");
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_PASSWORD", "Current password is incorrect.");
        }

        Instant now = Instant.now();
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);

        userRepository.incrementSecurityVersion(userId, now);
        long newVersion = user.getSecurityVersion() + 1;

        refreshTokenRepository.revokeAllByUserId(userId, now);
        sessionRepository.revokeAllActiveByUserId(
                userId, AuthSessionStatus.REVOKED, "PASSWORD_CHANGED", now);
        revocationService.updateSecurityVersionAfterCommit(userId, newVersion);
        securityEventService.recordEvent(userId, null, "PASSWORD_CHANGED", "SUCCESS", "All sessions revoked");
    }

    @Transactional(readOnly = true)
    public Page<AuthDtos.AuthSessionView> listSessions(
            String userId, String currentSessionId, Pageable pageable) {
        return sessionRepository.findByUserIdOrderByLastActivityAtDesc(userId, pageable)
                .map(s -> new AuthDtos.AuthSessionView(
                        s.getId(),
                        s.getId().equals(currentSessionId),
                        s.getDeviceLabel(),
                        s.getBrowserInfo(),
                        s.getStatus(),
                        s.getCreatedAt(),
                        s.getLastActivityAt(),
                        s.getExpiresAt(),
                        s.getRevokedAt(),
                        s.getRevocationReason()));
    }

    @Transactional
    public void revokeSession(String userId, String sessionId) {
        AuthSession session = sessionRepository.findByIdForUpdate(sessionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Session not found."));

        if (!session.getUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Cannot revoke another account's session.");
        }

        Instant now = Instant.now();
        if (session.getStatus() == AuthSessionStatus.ACTIVE) {
            session.revoke(AuthSessionStatus.REVOKED, "USER_REVOKED_SESSION", now);
            sessionRepository.save(session);
        }
        refreshTokenRepository.revokeFamily(session.getFamilyId(), now);
        revocationService.markSessionRevokedAfterCommit(
                session.getId(), session.getExpiresAt(), "USER_REVOKED_SESSION");
        if (meterRegistry != null) {
            meterRegistry.counter("crisisverse.auth.sessions.revoked", "reason", "single").increment();
        }
        securityEventService.recordEvent(userId, session.getId(), "SESSION_REVOKED", "SUCCESS", "Manual revocation");
    }

    @Transactional
    public AuthDtos.RevokeSessionsResponse revokeOtherSessions(String userId, String currentSessionId) {
        Instant now = Instant.now();
        List<AuthSession> active = sessionRepository.findByUserIdAndStatus(userId, AuthSessionStatus.ACTIVE);
        int count = 0;
        for (AuthSession s : active) {
            if (!s.getId().equals(currentSessionId)) {
                s.revoke(AuthSessionStatus.REVOKED, "REVOKE_OTHER_SESSIONS", now);
                sessionRepository.save(s);
                refreshTokenRepository.revokeFamily(s.getFamilyId(), now);
                revocationService.markSessionRevokedAfterCommit(
                        s.getId(), s.getExpiresAt(), "REVOKE_OTHER_SESSIONS");
                count++;
            }
        }
        if (meterRegistry != null && count > 0) {
            meterRegistry.counter("crisisverse.auth.sessions.revoked", "reason", "others").increment(count);
        }
        securityEventService.recordEvent(
                userId, currentSessionId, "OTHER_SESSIONS_REVOKED", "SUCCESS", "Revoked " + count + " sessions");
        return new AuthDtos.RevokeSessionsResponse(count, "Revoked " + count + " other active session(s).");
    }

    @Transactional
    public AuthDtos.RevokeSessionsResponse revokeAllSessions(String userId) {
        Instant now = Instant.now();
        UserAccount user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Account not found."));

        int count = sessionRepository.revokeAllActiveByUserId(
                userId, AuthSessionStatus.REVOKED, "REVOKE_ALL_SESSIONS", now);
        refreshTokenRepository.revokeAllByUserId(userId, now);
        userRepository.incrementSecurityVersion(userId, now);
        long newVer = user.getSecurityVersion() + 1;
        revocationService.updateSecurityVersionAfterCommit(userId, newVer);
        if (meterRegistry != null && count > 0) {
            meterRegistry.counter("crisisverse.auth.sessions.revoked", "reason", "all").increment(count);
        }
        securityEventService.recordEvent(
                userId, null, "ALL_SESSIONS_REVOKED", "SUCCESS", "Revoked " + count + " session(s)");
        return new AuthDtos.RevokeSessionsResponse(count, "Signed out of all sessions.");
    }

    @Transactional(readOnly = true)
    public Page<AuthDtos.SecurityEventView> listSecurityEvents(String userId, Pageable pageable) {
        return securityEventService.getUserEvents(userId, pageable)
                .map(e -> new AuthDtos.SecurityEventView(
                        e.getId(),
                        e.getSessionId(),
                        e.getEventType(),
                        e.getOutcome(),
                        e.getDetail(),
                        e.getCorrelationId(),
                        e.getCreatedAt()));
    }

    private AuthSession createSession(String userId, String familyId, String userAgent, Instant now) {
        String deviceLabel = sanitizeDeviceLabel(userAgent);
        String browserInfo = sanitizeBrowserInfo(userAgent);
        AuthSession session = new AuthSession(
                UUID.randomUUID().toString(),
                userId,
                familyId,
                deviceLabel,
                browserInfo,
                now,
                now.plusSeconds(refreshExpirationSec));
        sessionRepository.save(session);
        if (meterRegistry != null) {
            meterRegistry.counter("crisisverse.auth.sessions.created").increment();
        }
        return session;
    }

    private AuthResult issueTokens(UserAccount user, AuthSession session, Instant now) {
        String accessToken = jwtTokenService.generateAccessToken(
                user.getId(),
                user.getUsername(),
                user.getRole(),
                session.getId(),
                user.getSecurityVersion());
        String rawRefresh = generateSecureToken();
        String hash = sha256Hex(rawRefresh);

        refreshTokenRepository.save(new RefreshToken(
                UUID.randomUUID().toString(),
                user.getId(),
                hash,
                session.getFamilyId(),
                now,
                now.plusSeconds(refreshExpirationSec)));

        return new AuthResult(
                new AuthDtos.AuthResponse(accessToken, jwtTokenService.getAccessExpirationSec(), toView(user)),
                rawRefresh);
    }

    private static String sanitizeDeviceLabel(String ua) {
        if (ua == null || ua.isBlank()) return "Web Client";
        String lower = ua.toLowerCase(Locale.ROOT);
        if (lower.contains("windows")) return "Windows Desktop";
        if (lower.contains("mac os") || lower.contains("macintosh")) return "macOS Desktop";
        if (lower.contains("linux")) return "Linux Desktop";
        if (lower.contains("android")) return "Android Device";
        if (lower.contains("iphone") || lower.contains("ipad")) return "iOS Device";
        return "Web Client";
    }

    private static String sanitizeBrowserInfo(String ua) {
        if (ua == null || ua.isBlank()) return "Unknown Browser";
        String lower = ua.toLowerCase(Locale.ROOT);
        if (lower.contains("edg/")) return "Microsoft Edge";
        if (lower.contains("chrome/") && !lower.contains("edg/")) return "Chromium / Chrome";
        if (lower.contains("firefox/")) return "Mozilla Firefox";
        if (lower.contains("safari/") && !lower.contains("chrome/")) return "Apple Safari";
        return "HTTP Client";
    }

    private static void validateBcryptPasswordLength(String password) {
        if (password != null && password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "PASSWORD_TOO_LONG",
                    "Password exceeds the 72-byte BCrypt maximum length.");
        }
    }

    private static AuthDtos.UserAccountView toView(UserAccount user) {
        return new AuthDtos.UserAccountView(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getDisplayName(),
                user.getRole(),
                user.getStatus(),
                user.getCreatedAt());
    }

    private static String generateSecureToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
