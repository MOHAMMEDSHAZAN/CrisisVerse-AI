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

    public String generateAccessToken(String userId, String username, AccountRole role) {
        Instant now = Instant.now();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(userId)
                .claim("username", username)
                .claim("role", role.name())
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

        String userId = claims.getSubject();
        String username = claims.get("username", String.class);
        String roleStr = claims.get("role", String.class);
        if (userId == null || username == null || roleStr == null) {
            throw new IllegalArgumentException("Missing required JWT claims.");
        }
        return new AuthenticatedPrincipal(userId, username, AccountRole.valueOf(roleStr));
    }

    public long getAccessExpirationSec() {
        return accessExpirationSec;
    }
}
