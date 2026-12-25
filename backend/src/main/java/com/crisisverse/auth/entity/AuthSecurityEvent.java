package com.crisisverse.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "auth_security_events")
public class AuthSecurityEvent {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", length = 36)
    private String userId;

    @Column(name = "session_id", length = 36)
    private String sessionId;

    @Column(name = "event_type", nullable = false, length = 40)
    private String eventType;

    @Column(nullable = false, length = 20)
    private String outcome;

    @Column(length = 255)
    private String detail;

    @Column(name = "correlation_id", length = 64)
    private String correlationId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AuthSecurityEvent() {}

    public AuthSecurityEvent(
            String id,
            String userId,
            String sessionId,
            String eventType,
            String outcome,
            String detail,
            String correlationId,
            Instant createdAt) {
        this.id = id;
        this.userId = userId;
        this.sessionId = sessionId;
        this.eventType = eventType;
        this.outcome = outcome;
        this.detail = detail;
        this.correlationId = correlationId;
        this.createdAt = createdAt;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getSessionId() { return sessionId; }
    public String getEventType() { return eventType; }
    public String getOutcome() { return outcome; }
    public String getDetail() { return detail; }
    public String getCorrelationId() { return correlationId; }
    public Instant getCreatedAt() { return createdAt; }
}
