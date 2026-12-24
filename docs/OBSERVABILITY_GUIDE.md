# CrisisVerse AI — Observability, CI/CD & Backup Guides

## Observability (`CorrelationIdFilter`)
- Propagates `X-Correlation-Id` in MDC and response headers, logs `method`, `uri`, `status`, `durationMs` for `/api/**` (never logging passwords, JWTs, or raw payloads), and records Micrometer `crisisverse.http.requests`, `crisisverse.rate_limit.rejections`, and `crisisverse.sync.conflicts`.
- `/actuator/health` is public (`when_authorized` details); `/actuator/metrics` requires authentication (`401` unauthenticated).

## CI/CD (`.github/workflows/ci.yml`)
- Runs `frontend-ci` (`npm ci`, `format:check`, `typecheck`, `lint`, `test:run`, `build`, `npm audit --omit=dev`) and `backend-ci` (Temurin Java 21, `./mvnw clean verify`, JaCoCo artifact). Validated locally; remote GitHub Actions execution is unverified until pushed to GitHub.

## H2 Backup & Recovery
- Verified clean file-level backup of `./backend/data/crisisverse-dev.mv.db` (`356,352` bytes) into `backend/target/backup-verify/crisisverse-restored.mv.db` while DB is stopped.
