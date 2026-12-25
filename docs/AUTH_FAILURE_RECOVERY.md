# Authentication Failure Recovery

- **Security Redis `FLUSHALL` / Restart / Key Loss**: `DistributedRevocationService` always validates `UserAccount` (`ACTIVE`, `securityVersion`), `AuthSession` (`ACTIVE`), and `RevokedAccessToken` in PostgreSQL/H2, so no revoked session or disabled account can be resurrected.
- **Security Redis Outage (`fail-closed=true`)**: `JwtAuthenticationFilter` and `AuthRateLimitingFilter` return `503 SECURITY_DEPENDENCY_UNAVAILABLE` with `Retry-After: 5` rather than silently bypassing distributed security.
- **Local H2 Mode (`security.enabled=false`)**: Durable DB session validation and local in-memory rate limiting remain fully functional offline without Docker or Redis.
