# CrisisVerse AI — PostgreSQL Testcontainers & GitHub Actions CI

## Testcontainers Suite (`PostgresIntegrationIT`)
Runs against a real `postgres:16-alpine` container (`@ActiveProfiles("integration-test")`) on GitHub Actions Linux runners (`postgres-integration` job in `.github/workflows/ci.yml`):
1. Validates Flyway `V1`–`V4` migrations and Hibernate schema validation on fresh PostgreSQL 16.
2. Tests registration, campaign catalog, player profile, save creation, 4-thread concurrent `If-Match` save updates (`1` x `200`, `3` x `409`), storage quota count, and `EXPLAIN` query plan.
3. Tests `H2ToPostgresMigrator` dry-run and live cutover from a synthetic H2 database into an isolated PostgreSQL target database, verifying row counts and SHA-256 payload hashes.
