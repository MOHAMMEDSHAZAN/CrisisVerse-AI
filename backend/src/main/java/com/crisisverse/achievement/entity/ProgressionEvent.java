package com.crisisverse.achievement.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "progression_events")
public class ProgressionEvent {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "event_key", nullable = false, unique = true, length = 120)
    private String eventKey;

    @Column(name = "source_type", nullable = false, length = 30)
    private String sourceType;

    @Column(name = "reference_id", nullable = false, length = 60)
    private String referenceId;

    @Column(name = "xp_delta", nullable = false)
    private int xpDelta;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ProgressionEvent() {}

    public ProgressionEvent(
            String id, String userId, String eventKey, String sourceType, String referenceId, int xpDelta) {
        this.id = id;
        this.userId = userId;
        this.eventKey = eventKey;
        this.sourceType = sourceType;
        this.referenceId = referenceId;
        this.xpDelta = xpDelta;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getEventKey() { return eventKey; }
    public String getSourceType() { return sourceType; }
    public String getReferenceId() { return referenceId; }
    public int getXpDelta() { return xpDelta; }
    public Instant getCreatedAt() { return createdAt; }
}
