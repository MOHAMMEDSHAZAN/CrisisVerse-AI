package com.crisisverse.auth.token;

import com.crisisverse.auth.entity.AccountRole;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

public record AuthenticatedPrincipal(
        String userId,
        String username,
        AccountRole role,
        String sessionId,
        String jti,
        long securityVersion,
        Instant expiresAt) {

    public AuthenticatedPrincipal(String userId, String username, AccountRole role) {
        this(userId, username, role, null, null, 1L, null);
    }

    public Collection<? extends GrantedAuthority> authorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }
}
