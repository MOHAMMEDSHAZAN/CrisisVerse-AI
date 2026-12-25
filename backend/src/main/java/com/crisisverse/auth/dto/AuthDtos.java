package com.crisisverse.auth.dto;

import com.crisisverse.auth.entity.AccountRole;
import com.crisisverse.auth.entity.AccountStatus;
import com.crisisverse.auth.entity.AuthSessionStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Size(min = 3, max = 32)
            @Pattern(regexp = "^[a-zA-Z0-9_.-]+$", message = "Username may only contain letters, digits, _, ., -")
            String username,
            @NotBlank @Email @Size(max = 120) String email,
            @NotBlank @Size(min = 2, max = 60) String displayName,
            @NotBlank @Size(min = 8, max = 72) String password) {}

    public record LoginRequest(
            @NotBlank @Size(max = 120) String usernameOrEmail,
            @NotBlank @Size(max = 72) String password) {}

    public record ChangePasswordRequest(
            @NotBlank @Size(max = 72) String currentPassword,
            @NotBlank @Size(min = 8, max = 72) String newPassword) {}

    public record UserAccountView(
            String id,
            String username,
            String email,
            String displayName,
            AccountRole role,
            AccountStatus status,
            Instant createdAt) {}

    public record AuthResponse(
            String accessToken,
            long expiresInSec,
            UserAccountView user) {}

    public record AuthSessionView(
            String id,
            boolean current,
            String deviceLabel,
            String browserInfo,
            AuthSessionStatus status,
            Instant createdAt,
            Instant lastActivityAt,
            Instant expiresAt,
            Instant revokedAt,
            String revocationReason) {}

    public record SecurityEventView(
            String id,
            String sessionId,
            String eventType,
            String outcome,
            String detail,
            String correlationId,
            Instant createdAt) {}

    public record RevokeSessionsResponse(
            int revokedCount,
            String message) {}
}
