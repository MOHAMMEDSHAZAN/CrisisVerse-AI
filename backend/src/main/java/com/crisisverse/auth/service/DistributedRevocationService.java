package com.crisisverse.auth.service;

import com.crisisverse.auth.entity.AccountStatus;
import com.crisisverse.auth.entity.AuthSession;
import com.crisisverse.auth.entity.RevokedAccessToken;
import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.repository.AuthSessionRepository;
import com.crisisverse.auth.repository.RevokedAccessTokenRepository;
import com.crisisverse.auth.repository.UserAccountRepository;
import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.cache.CacheKeys;
import com.crisisverse.redis.RedisInfrastructureManager;
import com.crisisverse.redis.RedisProperties;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Authoritative distributed JWT and session revocation service.
 * Security Redis provides low-latency revocation hints; PostgreSQL/H2 remains authoritative
 * so Redis restarts or key evictions can never resurrect a revoked session or disabled account.
 */
@Service
public class DistributedRevocationService {
    private static final Logger log = LoggerFactory.getLogger(DistributedRevocationService.class);
    private static final long CLOCK_SKEW_SECONDS = 60L;

    public static class SecurityDependencyUnavailableException extends RuntimeException {
        public SecurityDependencyUnavailableException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    public record ValidationResult(boolean valid, String reason) {}

    private final RedisInfrastructureManager redisManager;
    private final RedisProperties redisProperties;
    private final UserAccountRepository userRepository;
    private final AuthSessionRepository sessionRepository;
    private final RevokedAccessTokenRepository revokedTokenRepository;
    private final MeterRegistry meterRegistry;

    public DistributedRevocationService(
            RedisInfrastructureManager redisManager,
            RedisProperties redisProperties,
            UserAccountRepository userRepository,
            AuthSessionRepository sessionRepository,
            RevokedAccessTokenRepository revokedTokenRepository,
            Optional<MeterRegistry> meterRegistry) {
        this.redisManager = redisManager;
        this.redisProperties = redisProperties;
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.meterRegistry = meterRegistry.orElse(null);
    }

    @Transactional(readOnly = true)
    public ValidationResult validatePrincipal(AuthenticatedPrincipal principal) {
        long start = System.nanoTime();
        try {
            String jtiHash = CacheKeys.sha256Hex(principal.jti());

            // 1. Fast-path Security Redis check when enabled
            if (redisProperties.isSecurityEnabled()) {
                StringRedisTemplate template = redisManager.getSecurityRedisTemplate();
                if (template == null) {
                    if (redisProperties.isSecurityFailClosed()) {
                        throw new SecurityDependencyUnavailableException("Security Redis template unavailable.", null);
                    }
                } else {
                    try {
                        List<String> keys = List.of(
                                revokedJtiKey(jtiHash),
                                revokedSidKey(principal.sessionId()),
                                userSecVerKey(principal.userId()));
                        List<String> values = template.opsForValue().multiGet(keys);
                        if (values != null && values.size() == 3) {
                            if (values.get(0) != null) {
                                recordMetric("crisisverse.auth.revoked_token.rejections", "jti");
                                return new ValidationResult(false, "REVOKED_ACCESS_TOKEN");
                            }
                            if (values.get(1) != null) {
                                recordMetric("crisisverse.auth.revoked_token.rejections", "session");
                                return new ValidationResult(false, "REVOKED_SESSION");
                            }
                            if (values.get(2) != null) {
                                long currentVer = Long.parseLong(values.get(2));
                                if (currentVer > principal.securityVersion()) {
                                    recordMetric("crisisverse.auth.security_version.mismatches", "redis");
                                    return new ValidationResult(false, "SECURITY_VERSION_MISMATCH");
                                }
                            }
                        }
                    } catch (Exception ex) {
                        recordMetric("crisisverse.auth.redis_lookup.failures", "validate");
                        log.warn("Security Redis lookup failed during JWT validation: {}", ex.getMessage());
                        if (redisProperties.isSecurityFailClosed()) {
                            throw new SecurityDependencyUnavailableException(
                                    "Security Redis unavailable during token validation.", ex);
                        }
                    }
                }
            }

            // 2. Authoritative database validation (prevents session resurrection after Redis restart/loss)
            UserAccount user = userRepository.findById(principal.userId()).orElse(null);
            if (user == null || user.getStatus() != AccountStatus.ACTIVE) {
                recordMetric("crisisverse.auth.revoked_token.rejections", "account_disabled");
                return new ValidationResult(false, "ACCOUNT_INACTIVE");
            }
            if (user.getSecurityVersion() != principal.securityVersion()) {
                recordMetric("crisisverse.auth.security_version.mismatches", "db");
                return new ValidationResult(false, "SECURITY_VERSION_MISMATCH");
            }

            AuthSession session = sessionRepository.findById(principal.sessionId()).orElse(null);
            if (session == null || !session.isActiveAt(Instant.now())) {
                recordMetric("crisisverse.auth.revoked_token.rejections", "session_db");
                return new ValidationResult(false, "SESSION_INACTIVE");
            }

            if (revokedTokenRepository.existsByJtiHash(jtiHash)) {
                recordMetric("crisisverse.auth.revoked_token.rejections", "jti_db");
                return new ValidationResult(false, "REVOKED_ACCESS_TOKEN");
            }

            return new ValidationResult(true, "VALID");
        } finally {
            if (meterRegistry != null) {
                meterRegistry.timer("crisisverse.auth.session_validation.duration")
                        .record(Duration.ofNanos(System.nanoTime() - start));
            }
        }
    }

    @Transactional
    public void revokeAccessToken(
            String jti, String sessionId, String userId, String reason, Instant expiresAt) {
        if (jti == null || jti.isBlank()) return;
        Instant now = Instant.now();
        Instant safeExp = expiresAt != null ? expiresAt : now.plusSeconds(900);
        String jtiHash = CacheKeys.sha256Hex(jti);

        if (!revokedTokenRepository.existsByJtiHash(jtiHash)) {
            revokedTokenRepository.save(new RevokedAccessToken(jtiHash, sessionId, userId, reason, now, safeExp));
        }

        long ttlSec = Math.max(60L, Duration.between(now, safeExp).getSeconds() + CLOCK_SKEW_SECONDS);
        runAfterCommit(() -> writeRedisKey(revokedJtiKey(jtiHash), reason, Duration.ofSeconds(ttlSec)));
    }

    public void markSessionRevokedAfterCommit(String sessionId, Instant sessionExpiresAt, String reason) {
        if (sessionId == null || sessionId.isBlank()) return;
        long remaining = sessionExpiresAt != null
                ? Math.max(60L, Duration.between(Instant.now(), sessionExpiresAt).getSeconds() + CLOCK_SKEW_SECONDS)
                : 3600L;
        runAfterCommit(() -> writeRedisKey(revokedSidKey(sessionId), reason, Duration.ofSeconds(Math.min(remaining, 86400L))));
    }

    public void updateSecurityVersionAfterCommit(String userId, long newSecurityVersion) {
        runAfterCommit(() -> writeRedisKey(
                userSecVerKey(userId), String.valueOf(newSecurityVersion), Duration.ofHours(24)));
    }

    private void writeRedisKey(String key, String value, Duration ttl) {
        if (!redisProperties.isSecurityEnabled()) return;
        StringRedisTemplate template = redisManager.getSecurityRedisTemplate();
        if (template == null) return;
        try {
            template.opsForValue().set(key, value, ttl);
        } catch (Exception ex) {
            recordMetric("crisisverse.auth.redis_write.failures", "revoke");
            log.warn("Failed to write Security Redis revocation key (DB remains authoritative): {}", ex.getMessage());
        }
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private String revokedJtiKey(String jtiHash) {
        return redisProperties.getKeyPrefix() + ":security:revoked-jti:" + jtiHash;
    }

    private String revokedSidKey(String sessionId) {
        return redisProperties.getKeyPrefix() + ":security:revoked-sid:" + sessionId;
    }

    private String userSecVerKey(String userId) {
        return redisProperties.getKeyPrefix() + ":security:user-secver:" + userId;
    }

    private void recordMetric(String name, String reason) {
        if (meterRegistry != null) {
            meterRegistry.counter(name, "reason", reason).increment();
        }
    }
}
