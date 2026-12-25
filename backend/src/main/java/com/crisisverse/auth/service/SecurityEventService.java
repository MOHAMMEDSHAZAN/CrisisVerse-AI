package com.crisisverse.auth.service;

import com.crisisverse.auth.entity.AuthSecurityEvent;
import com.crisisverse.auth.repository.AuthSecurityEventRepository;
import com.crisisverse.auth.repository.AuthSessionRepository;
import com.crisisverse.auth.repository.RefreshTokenRepository;
import com.crisisverse.auth.repository.RevokedAccessTokenRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SecurityEventService {
    private final AuthSecurityEventRepository eventRepository;
    private final AuthSessionRepository sessionRepository;
    private final RevokedAccessTokenRepository revokedTokenRepository;
    private final RefreshTokenRepository refreshTokenRepository;

    public SecurityEventService(
            AuthSecurityEventRepository eventRepository,
            AuthSessionRepository sessionRepository,
            RevokedAccessTokenRepository revokedTokenRepository,
            RefreshTokenRepository refreshTokenRepository) {
        this.eventRepository = eventRepository;
        this.sessionRepository = sessionRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordEventInNewTx(
            String userId, String sessionId, String eventType, String outcome, String detail) {
        saveEvent(userId, sessionId, eventType, outcome, detail);
    }

    @Transactional
    public void recordEvent(
            String userId, String sessionId, String eventType, String outcome, String detail) {
        saveEvent(userId, sessionId, eventType, outcome, detail);
    }

    private void saveEvent(
            String userId, String sessionId, String eventType, String outcome, String detail) {
        String safeDetail = detail == null ? null : (detail.length() > 240 ? detail.substring(0, 240) : detail);
        eventRepository.save(new AuthSecurityEvent(
                UUID.randomUUID().toString(),
                userId,
                sessionId,
                eventType,
                outcome,
                safeDetail,
                MDC.get("correlationId"),
                Instant.now()));
    }

    @Transactional(readOnly = true)
    public Page<AuthSecurityEvent> getUserEvents(String userId, Pageable pageable) {
        return eventRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
    }

    @Transactional
    public int cleanupExpiredAuthRecords(int sessionRetentionDays, int eventRetentionDays) {
        Instant now = Instant.now();
        int removedTokens = revokedTokenRepository.deleteExpiredBefore(now.minusSeconds(60));
        int removedSessions = sessionRepository.deleteExpiredBefore(now.minus(sessionRetentionDays, ChronoUnit.DAYS));
        int removedRefresh = refreshTokenRepository.deleteExpiredBefore(now.minus(sessionRetentionDays, ChronoUnit.DAYS));
        int removedEvents = eventRepository.deleteOlderThan(now.minus(eventRetentionDays, ChronoUnit.DAYS));
        return removedTokens + removedSessions + removedRefresh + removedEvents;
    }
}
