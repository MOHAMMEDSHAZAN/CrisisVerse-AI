package com.crisisverse.auth.service;

import com.crisisverse.auth.dto.AuthDtos;
import com.crisisverse.auth.entity.AccountRole;
import com.crisisverse.auth.entity.AccountStatus;
import com.crisisverse.auth.entity.RefreshToken;
import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.repository.RefreshTokenRepository;
import com.crisisverse.auth.repository.UserAccountRepository;
import com.crisisverse.auth.token.JwtTokenService;
import com.crisisverse.common.ApiException;
import com.crisisverse.player.service.PlayerProfileService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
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
    private final PlayerProfileService playerProfileService;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final long refreshExpirationSec;

    public AuthService(
            UserAccountRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PlayerProfileService playerProfileService,
            PasswordEncoder passwordEncoder,
            JwtTokenService jwtTokenService,
            @Value("${crisisverse.security.jwt.refresh-expiration-sec}") long refreshExpirationSec) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.playerProfileService = playerProfileService;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
        this.refreshExpirationSec = refreshExpirationSec;
    }

    public record AuthResult(AuthDtos.AuthResponse response, String rawRefreshToken) {}

    @Transactional
    public AuthResult register(AuthDtos.RegisterRequest req) {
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

        return issueTokens(user, UUID.randomUUID().toString(), now);
    }

    @Transactional
    public AuthResult login(AuthDtos.LoginRequest req) {
        validateBcryptPasswordLength(req.password());

        String input = req.usernameOrEmail().trim();
        String normalizedEmail = input.toLowerCase(Locale.ROOT);

        UserAccount user = userRepository.findByUsername(input)
                .or(() -> userRepository.findByEmail(normalizedEmail))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid username or password."));

        if (user.getStatus() == AccountStatus.DISABLED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Account is disabled.");
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid username or password.");
        }

        return issueTokens(user, UUID.randomUUID().toString(), Instant.now());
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

        if (existing.isRevoked()) {
            // Reuse detected: revoke the entire token family immediately
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_REUSED", "Refresh token has already been used or revoked.");
        }

        if (existing.isExpired(now)) {
            existing.revoke(now, null);
            refreshTokenRepository.save(existing);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED", "Refresh token has expired.");
        }

        UserAccount user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "Account not found."));

        if (user.getStatus() == AccountStatus.DISABLED) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Account is disabled.");
        }

        AuthResult next = issueTokens(user, existing.getFamilyId(), now);
        existing.revoke(now, sha256Hex(next.rawRefreshToken()));
        refreshTokenRepository.save(existing);
        return next;
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) return;
        refreshTokenRepository.findByTokenHashForUpdate(sha256Hex(rawRefreshToken))
                .ifPresent(rt -> {
                    if (!rt.isRevoked()) {
                        rt.revoke(Instant.now(), null);
                        refreshTokenRepository.save(rt);
                    }
                });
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
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_PASSWORD", "Current password is incorrect.");
        }

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllByUserId(userId, Instant.now());
    }

    private AuthResult issueTokens(UserAccount user, String familyId, Instant now) {
        String accessToken = jwtTokenService.generateAccessToken(user.getId(), user.getUsername(), user.getRole());
        String rawRefresh = generateSecureToken();
        String hash = sha256Hex(rawRefresh);

        refreshTokenRepository.save(new RefreshToken(
                UUID.randomUUID().toString(),
                user.getId(),
                hash,
                familyId,
                now,
                now.plusSeconds(refreshExpirationSec)));

        return new AuthResult(
                new AuthDtos.AuthResponse(accessToken, jwtTokenService.getAccessExpirationSec(), toView(user)),
                rawRefresh);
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
