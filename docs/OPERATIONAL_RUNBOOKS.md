# Operational Runbooks & Production Readiness (Phase 12D–12E)

## Runbooks
1. **PostgreSQL / PostGIS Outage:** Check `docker compose ps postgres-postgis`, inspect connection pool metrics (`hikaricp_connections_active`), restore from latest SHA-256-verified `pg_dump` using the Phase 6G DR drill procedure.
2. **Redis Security Outage:** Security rate limiter and JWT revocation fail closed by design; restore `redis-security` before resuming authenticated traffic.
3. **Python AI Service Outage:** Java `AiEngineClientService` circuit breaker opens automatically and routes to `JAVA_HEURISTIC_FALLBACK` (`heuristic-urgency-dispatch-v1`).
4. **Migration Rollback:** Flyway migrations (`V1`–`V11`) are additive; restore pre-migration PostgreSQL snapshot if schema rollback is required.

## Phase 13 Production Deployment Prerequisites
- Provision TLS certificates for HTTPS and WSS (`wss://`).
- Configure production Android signing keystore via protected CI secrets.
- Configure external secret manager for `JWT_SECRET`, `DB_PASSWORD`, and Redis passwords.
