package com.crisisverse.auth.token;

import com.crisisverse.auth.service.DistributedRevocationService;
import com.crisisverse.auth.service.DistributedRevocationService.SecurityDependencyUnavailableException;
import com.crisisverse.auth.service.DistributedRevocationService.ValidationResult;
import com.crisisverse.auth.service.SecurityEventService;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtTokenService jwtTokenService;
    private final DistributedRevocationService revocationService;
    private final SecurityEventService securityEventService;

    public JwtAuthenticationFilter(
            JwtTokenService jwtTokenService,
            DistributedRevocationService revocationService,
            SecurityEventService securityEventService) {
        this.jwtTokenService = jwtTokenService;
        this.revocationService = revocationService;
        this.securityEventService = securityEventService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            try {
                AuthenticatedPrincipal principal = jwtTokenService.parseAndValidate(token);
                ValidationResult validation = revocationService.validatePrincipal(principal);
                if (!validation.valid()) {
                    SecurityContextHolder.clearContext();
                    securityEventService.recordEventInNewTx(
                            principal.userId(),
                            principal.sessionId(),
                            "REVOKED_TOKEN_REJECTED",
                            "REJECTED",
                            validation.reason());
                } else {
                    var auth = new UsernamePasswordAuthenticationToken(
                            principal, null, principal.authorities());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            } catch (SecurityDependencyUnavailableException ex) {
                SecurityContextHolder.clearContext();
                String cid = MDC.get("correlationId");
                String cidSafe = cid == null ? "" : cid.replace("\"", "");
                response.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
                response.setHeader("Retry-After", "5");
                response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
                response.getWriter().write(String.format(
                        "{\"title\":\"SECURITY_DEPENDENCY_UNAVAILABLE\",\"status\":503,\"detail\":\"Distributed authentication security service is temporarily unavailable.\",\"correlationId\":\"%s\"}",
                        cidSafe));
                return;
            } catch (JwtException | IllegalArgumentException ex) {
                SecurityContextHolder.clearContext();
            }
        }
        filterChain.doFilter(request, response);
    }
}
