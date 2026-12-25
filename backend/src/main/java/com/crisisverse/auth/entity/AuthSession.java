package com.crisisverse.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "auth_sessions")
public class AuthSession {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "family_id", nullable = false, unique = true, length = 36)
    private String familyId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AuthSessionStatus status;

    @Column(name = "device_label", nullable = false, length = 80)
    private String deviceLabel;

    @Column(name = "browser_info", nullable = false, length = 120)
    private String browserInfo;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "last_activity_at", nullable = false)
    private Instant lastActivityAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "revocation_reason", length = 80)
    private String revocationReason;

    @Version
    @Column(nullable = false)
    private long version;

    protected AuthSession() {}

    public AuthSession(
            String id,
            String userId,
            String familyId,
            String deviceLabel,
            String browserInfo,
            Instant now,
            Instant expiresAt) {
        this.id = id;
        this.userId = userId;
        this.familyId = familyId;
        this.status = AuthSessionStatus.ACTIVE;
        this.deviceLabel = deviceLabel;
        this.browserInfo = browserInfo;
        this.createdAt = now;
        this.lastActivityAt = now;
        this.expiresAt = expiresAt;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getFamilyId() { return familyId; }
    public AuthSessionStatus getStatus() { return status; }
    public String getDeviceLabel() { return deviceLabel; }
    public String getBrowserInfo() { return browserInfo; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getLastActivityAt() { return lastActivityAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public String getRevocationReason() { return revocationReason; }
    public long getVersion() { return version; }

    public boolean isActiveAt(Instant now) {
        return status == AuthSessionStatus.ACTIVE && !expiresAt.isBefore(now);
    }

    public void touch(Instant now, Instant newExpiresAt) {
        this.lastActivityAt = now;
        if (newExpiresAt != null && newExpiresAt.isAfter(this.expiresAt)) {
            this.expiresAt = newExpiresAt;
        }
    }

    public void revoke(AuthSessionStatus targetStatus, String reason, Instant now) {
        this.status = targetStatus;
        this.revocationReason = reason;
        this.revokedAt = now;
    }
}
