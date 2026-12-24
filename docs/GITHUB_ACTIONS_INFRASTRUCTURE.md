# CrisisVerse AI — GitHub Actions CI Infrastructure

- **`frontend-ci`:** Runs on `ubuntu-latest` with Node 22 (`npm ci`, `format:check`, `typecheck`, `lint`, `test:run`, `build`, `npm audit --omit=dev`).
- **`backend-ci`:** Runs on `ubuntu-latest` with Temurin Java 21 (`./mvnw clean verify` + JaCoCo artifact upload).
- **`postgres-integration`:** Runs on `ubuntu-latest` with Docker Engine + Testcontainers `postgres:16-alpine` (`./mvnw test -Dtest=PostgresIntegrationIT`).
