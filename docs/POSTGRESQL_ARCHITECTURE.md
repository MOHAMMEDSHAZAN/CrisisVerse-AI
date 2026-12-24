# CrisisVerse AI — PostgreSQL Architecture & Profiles

## Spring Boot Profiles
- `dev` / `dev-h2`: Local H2 file-backed database (`./data/crisisverse-dev`), H2 console enabled.
- `dev-postgres`: PostgreSQL (`org.postgresql.Driver`), HikariCP pool (`DB_POOL_SIZE=10`), H2 console disabled.
- `test`: In-memory H2 for fast JUnit/MockMvc suite.
- `integration-test`: Testcontainers `postgres:16-alpine` with Flyway `V1`–`V4` and Hibernate `ddl-auto: validate`.
- `prod`: Strict PostgreSQL (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `DB_POOL_SIZE=20`, `JWT_SECRET`, `cookie.secure=true`, `same-site=Strict`). Never falls back to H2.

## Flyway Compatibility (`V1`–`V4`)
- `VARCHAR(36)` UUIDs, `TIMESTAMP WITH TIME ZONE`, `BOOLEAN`, and `BYTEA` (mapped via `byte[]` without `@Lob`) ensure identical DDL and Hibernate validation across H2 (`MODE=PostgreSQL`) and PostgreSQL 16.
- `V4__query_indexes.sql` adds `idx_mission_sessions_user_status ON mission_sessions(user_id, status)`.
