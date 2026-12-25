# Container Failure Recovery

- **`backend-a` stopped**: Nginx marks `backend-a` down (`max_fails=2`) and routes traffic to `backend-b`.
- **`redis-cache` stopped**: `CacheService` trips its 5s circuit cooldown and falls back to PostgreSQL (`200 OK` on `/api/v1/campaign/missions`).
- **`redis-security` stopped**: `AuthRateLimitingFilter` and `JwtAuthenticationFilter` fail closed with `503 SECURITY_DEPENDENCY_UNAVAILABLE` (`Retry-After: 5`) and recover automatically when `redis-security` restarts.
- **Single-Instance Data Tier Limitation**: `postgres-postgis`, `redis-cache`, and `redis-security` are single containers in this phase (not HA clusters).
