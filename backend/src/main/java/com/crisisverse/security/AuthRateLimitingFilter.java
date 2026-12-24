package com.crisisverse.security;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.cache.CacheKeys;
import com.crisisverse.ratelimit.InMemoryRateLimiter;
import com.crisisverse.ratelimit.RateLimitPolicyRegistry;
import com.crisisverse.ratelimit.RateLimiter.RateLimitDecision;
import com.crisisverse.ratelimit.RateLimiter.RateLimitPolicy;
import com.crisisverse.ratelimit.RedisRateLimiter;
import com.crisisverse.redis.RedisProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Distributed rate-limiting filter across /api/v1/**.
 * Delegates to RedisRateLimiter (atomic Lua token bucket on Security Redis)
 * or InMemoryRateLimiter in explicit local H2 development mode.
 */
@Component
public class AuthRateLimitingFilter extends OncePerRequestFilter {
    private final RedisRateLimiter redisRateLimiter;
    private final InMemoryRateLimiter inMemoryRateLimiter;
    private final RateLimitPolicyRegistry policyRegistry;
    private final RedisProperties redisProperties;

    public AuthRateLimitingFilter(
            RedisRateLimiter redisRateLimiter,
            InMemoryRateLimiter inMemoryRateLimiter,
            RateLimitPolicyRegistry policyRegistry,
            RedisProperties redisProperties) {
        this.redisRateLimiter = redisRateLimiter;
        this.inMemoryRateLimiter = inMemoryRateLimiter;
        this.policyRegistry = policyRegistry;
        this.redisProperties = redisProperties;
    }

    public void setMaxRequestsPerMinuteForTest(int max) {
        inMemoryRateLimiter.overrideCapacityForTest("AUTH_LOGIN", max);
        inMemoryRateLimiter.overrideCapacityForTest("AUTH_REGISTER", max);
        inMemoryRateLimiter.overrideCapacityForTest("AUTH_REFRESH", max);
        inMemoryRateLimiter.overrideCapacityForTest("AUTH_PASSWORD_CHANGE", max);
        inMemoryRateLimiter.overrideCapacityForTest("API_GENERAL", max);
    }

    public void resetForTest() {
        inMemoryRateLimiter.resetForTest();
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (!uri.startsWith("/api/v1/")) {
            return true;
        }
        return "/api/v1/health".equals(uri)
                || "/api/v1/infrastructure/status".equals(uri)
                || "/api/v1/spatial/capabilities".equals(uri)
                || "/api/v1/auth/csrf".equals(uri);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        RateLimitPolicy policy = policyRegistry.resolve(request.getMethod(), request.getRequestURI());
        String identity = resolveHashedIdentity(request);
        RateLimitDecision decision = redisRateLimiter.checkAndConsume(policy, identity);

        response.setHeader("X-RateLimit-Limit", String.valueOf(decision.limit()));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(decision.remaining()));

        String cid = MDC.get("correlationId");
        String cidSafe = cid == null ? "" : cid.replace("\"", "");

        if (decision.dependencyUnavailable()) {
            response.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
            response.setHeader("Retry-After", String.valueOf(Math.max(1L, decision.retryAfterSeconds())));
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.getWriter().write(String.format(
                    "{\"title\":\"SECURITY_DEPENDENCY_UNAVAILABLE\",\"status\":503,\"detail\":\"Distributed security rate limiter is temporarily unavailable.\",\"correlationId\":\"%s\"}",
                    cidSafe));
            return;
        }

        if (!decision.allowed()) {
            long retryAfter = Math.max(1L, decision.retryAfterSeconds());
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(retryAfter));
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.getWriter().write(String.format(
                    "{\"title\":\"RATE_LIMIT_EXCEEDED\",\"status\":429,\"detail\":\"Rate limit exceeded for %s. Retry after %d seconds.\",\"retryAfterSeconds\":%d,\"correlationId\":\"%s\"}",
                    policy.group(), retryAfter, retryAfter, cidSafe));
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String resolveHashedIdentity(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof AuthenticatedPrincipal p) {
            return "u_" + CacheKeys.sha256Hex(p.userId()).substring(0, 24);
        }
        String ip = request.getRemoteAddr();
        if (redisProperties.isTrustProxyHeaders()) {
            String fwd = request.getHeader("X-Forwarded-For");
            if (fwd != null && !fwd.isBlank()) {
                ip = fwd.split(",")[0].trim();
            }
        }
        String safeIp = (ip == null || ip.isBlank()) ? "unknown" : ip;
        return "ip_" + CacheKeys.sha256Hex(safeIp).substring(0, 24);
    }
}
