package com.crisisverse.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "revoked_access_tokens")
public class RevokedAccessToken {
    @Id
    @Column(name = "jti_hash", length = 64)
    private String jtiHash;

    @Column(name = "session_id", length = 36)
    private String sessionId;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(nullable = false, length = 80)
    private String reason;

    @Column(name = "revoked_at", nullable = false)
    private Instant revokedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    protected RevokedAccessToken() {}

    public RevokedAccessToken(
            String jtiHash,
            String sessionId,
            String userId,
            String reason,
            Instant revokedAt,
            Instant expiresAt) {
        this.jtiHash = jtiHash;
        this.sessionId = sessionId;
        this.userId = userId;
        this.reason = reason;
        this.revokedAt = revokedAt;
        this.expiresAt = expiresAt;
    }

    public String getJtiHash() { return jtiHash; }
    public String getSessionId() { return sessionId; }
    public String getUserId() { return userId; }
    public String getReason() { return reason; }
    public Instant getRevokedAt() { return revokedAt; }
    public Instant getExpiresAt() { return expiresAt; }
}
