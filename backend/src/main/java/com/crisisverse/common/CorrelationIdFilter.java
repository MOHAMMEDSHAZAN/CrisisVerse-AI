package com.crisisverse.common;

import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(CorrelationIdFilter.class);
    public static final String HEADER = "X-Correlation-Id";

    private final MeterRegistry meterRegistry;

    public CorrelationIdFilter(Optional<MeterRegistry> meterRegistry) {
        this.meterRegistry = meterRegistry.orElse(null);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String cid = request.getHeader(HEADER);
        if (cid == null || cid.isBlank() || cid.length() > 64) {
            cid = UUID.randomUUID().toString();
        }
        MDC.put("correlationId", cid);
        response.setHeader(HEADER, cid);
        long start = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long elapsedNs = System.nanoTime() - start;
            long elapsedMs = elapsedNs / 1_000_000;
            int status = response.getStatus();
            if (meterRegistry != null) {
                meterRegistry.timer("crisisverse.http.requests", "method", request.getMethod(), "status", String.valueOf(status))
                        .record(Duration.ofNanos(elapsedNs));
                if (status == 429) {
                    meterRegistry.counter("crisisverse.rate_limit.rejections").increment();
                } else if (status == 409) {
                    meterRegistry.counter("crisisverse.sync.conflicts").increment();
                }
            }
            if (request.getRequestURI().startsWith("/api/")) {
                log.info("method={} uri={} status={} durationMs={}", request.getMethod(), request.getRequestURI(), status, elapsedMs);
            }
            MDC.remove("correlationId");
        }
    }
}
