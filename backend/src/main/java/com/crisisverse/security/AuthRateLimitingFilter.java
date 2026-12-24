package com.crisisverse.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Local in-memory rate limiter for /api/v1/auth/** endpoints.
 * Limitation: Single-instance memory only; distributed deployments require Redis-backed rate limiting.
 */
@Component
public class AuthRateLimitingFilter extends OncePerRequestFilter {
    private static final int DEFAULT_MAX_REQUESTS_PER_MINUTE = 40;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();
    private volatile int maxRequestsPerMinute = DEFAULT_MAX_REQUESTS_PER_MINUTE;

    public void setMaxRequestsPerMinuteForTest(int max) {
        this.maxRequestsPerMinute = max;
        this.counters.clear();
    }

    public void resetForTest() {
        this.maxRequestsPerMinute = DEFAULT_MAX_REQUESTS_PER_MINUTE;
        this.counters.clear();
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/v1/auth/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String key = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        long currentMinute = Instant.now().getEpochSecond() / 60;

        WindowCounter counter = counters.compute(key, (k, existing) -> {
            if (existing == null || existing.minute != currentMinute) {
                return new WindowCounter(currentMinute, 1);
            }
            existing.count++;
            return existing;
        });

        if (counter.count > maxRequestsPerMinute) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.getWriter().write(
                    "{\"title\":\"RATE_LIMIT_EXCEEDED\",\"status\":429,\"detail\":\"Too many authentication requests.\"}");
            return;
        }
        filterChain.doFilter(request, response);
    }

    private static final class WindowCounter {
        final long minute;
        int count;

        WindowCounter(long minute, int count) {
            this.minute = minute;
            this.count = count;
        }
    }
}
