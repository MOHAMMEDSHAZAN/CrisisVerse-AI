# Redis Failure Recovery & Degradation

## Cache Redis Outage
- `CacheService` catches Redis exceptions, opens a `5,000 ms` circuit cooldown (`crisisverse.cache.fallbacks` metric), and falls back to the authoritative PostgreSQL/H2 loader.
- `cacheRedisHealthIndicator` reports `DEGRADED` rather than shutting down the application.

## Security Redis Outage
- When `crisisverse.redis.security.enabled=true` and `fail-closed=true` (production & `redis-test`), a Security Redis failure on fail-closed policies returns **HTTP 503** (`SECURITY_DEPENDENCY_UNAVAILABLE`) with `Retry-After: 5` instead of silently permitting unrestricted auth/optimization requests.
- `InMemoryRateLimiter` is used only when `security.enabled=false` (explicit local H2 development).
