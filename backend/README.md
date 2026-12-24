# CrisisVerse AI — Backend Service

**Stack:** Java 21, Spring Boot, PostgreSQL + PostGIS, Redis, REST + WebSockets, JUnit 5

## Status
Phase 1: Directory and architectural boundary prepared. Full Spring Boot initialization and Maven/Gradle build will occur in Phase 3.

## Planned Structure
- `src/main/java/com/crisisverse/`
  - `api/` — REST controllers & WebSocket handlers
  - `domain/` — Core disaster, entity, resource, and scenario domain models
  - `service/` — Application services & orchestration
  - `repository/` — PostGIS spatial repositories & Redis cache adapters
  - `config/` — Security, CORS, WebSocket, and environment configuration
- `src/test/java/com/crisisverse/` — JUnit 5 unit and integration tests

> **Note:** Local environment currently has Java 17 installed; Java 21 (or Docker) will be required when building the backend service.
