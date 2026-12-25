# CrisisVerse AI — Operational Runbook & Observability Guide

## 1. Actuator & Micrometer Observability
- **Internal Actuator Endpoints (blocked externally by Nginx `403`):** `/actuator/health`, `/actuator/info`, `/actuator/metrics`
- **Public Health & Infra Status:** `GET /api/v1/health`, `GET /api/v1/infrastructure/status`
- **Tracked Metrics:** HTTP request latency & status codes (`CorrelationIdFilter`), HikariCP pool usage, JVM memory/GC, Redis cache hits/misses, Security Redis rate-limit rejections (`429`), session revocations, and `503 SECURITY_DEPENDENCY_UNAVAILABLE` events.
- **Privacy Guardrail:** Metrics/logs never emit `userId`, `sessionId`, raw JWTs, refresh tokens, or passwords as labels.

## 2. Common Incident Playbooks
1. **HTTP `503 SECURITY_DEPENDENCY_UNAVAILABLE`:** Security Redis is unreachable or out of memory (`noeviction`). Check `docker compose ps redis-security`, inspect `redis-cli INFO memory`, and restore `redis-security`. Fail-closed behavior is intentional.
2. **Cache Degraded (High DB Load):** Verify `redis-cache` (`allkeys-lru`); application falls back to PostgreSQL automatically.
3. **Database Disaster Recovery:** Run `infrastructure/scripts/verify-backup.sh <dump>` then `infrastructure/scripts/restore-postgres.sh --file <dump> --target-db <target> --revoke-sessions` before switching `DB_URL`.
