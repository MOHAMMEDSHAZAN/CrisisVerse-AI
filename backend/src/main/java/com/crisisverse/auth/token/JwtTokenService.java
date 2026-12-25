package com.crisisverse.auth.token;

import com.crisisverse.auth.entity.AccountRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtTokenService {
    private final SecretKey signingKey;
    private final String issuer;
    private final String audience;
    private final long accessExpirationSec;

    public JwtTokenService(
            @Value("${crisisverse.security.jwt.secret}") String secret,
            @Value("${crisisverse.security.jwt.issuer}") String issuer,
            @Value("${crisisverse.security.jwt.audience}") String audience,
            @Value("${crisisverse.security.jwt.access-expiration-sec}") long accessExpirationSec) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT signing secret must be configured.");
        }
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException("JWT signing secret must be at least 32 bytes.");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.issuer = issuer;
        this.audience = audience;
        this.accessExpirationSec = accessExpirationSec;
    }

    public String generateAccessToken(
            String userId, String username, AccountRole role, String sessionId, long securityVersion) {
        Instant now = Instant.now();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(userId)
                .claim("username", username)
                .claim("role", role.name())
                .claim("sid", sessionId)
                .claim("securityVersion", securityVersion)
                .issuer(issuer)
                .audience()
                .add(audience)
                .and()
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(accessExpirationSec)))
                .signWith(signingKey)
                .compact();
    }

    public AuthenticatedPrincipal parseAndValidate(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(issuer)
                .requireAudience(audience)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String jti = claims.getId();
        String userId = claims.getSubject();
        String username = claims.get("username", String.class);
        String roleStr = claims.get("role", String.class);
        String sessionId = claims.get("sid", String.class);
        Number secVerNum = claims.get("securityVersion", Number.class);
        Date exp = claims.getExpiration();

        if (jti == null || jti.isBlank()
                || userId == null || userId.isBlank()
                || username == null || username.isBlank()
                || roleStr == null || roleStr.isBlank()
                || sessionId == null || sessionId.isBlank()
                || secVerNum == null
                || exp == null) {
            throw new IllegalArgumentException("Missing required JWT session or security claims.");
        }

        long securityVersion = secVerNum.longValue();
        if (securityVersion < 1L) {
            throw new IllegalArgumentException("Invalid account securityVersion claim.");
        }

        return new AuthenticatedPrincipal(
                userId,
                username,
                AccountRole.valueOf(roleStr),
                sessionId,
                jti,
                securityVersion,
                exp.toInstant());
    }

    public long getAccessExpirationSec() {
        return accessExpirationSec;
    }
}
