# Container Persistence

- **Named Volumes**:
  - `postgres_postgis_data` -> `/var/lib/postgresql/data` (authoritative accounts, sessions, revocations, saves, replays, timelines, spatial datasets)
  - `redis_security_data` -> `/data` (`redis-security` AOF `everysec`)
- **`redis-cache`** intentionally uses no persistent volume (`allkeys-lru`), so cache restarts never risk stale data or corrupt persistent state.
- **Limitation**: `appendfsync everysec` on `redis-security` can lose up to 1 second of rate-limit token-bucket counters on abrupt power loss; durable session/JWT validity remains backed by PostgreSQL.
