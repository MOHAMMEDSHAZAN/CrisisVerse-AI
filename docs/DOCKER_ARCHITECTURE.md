# Docker Containerization Architecture (Phase 6F)

## 6-Service Compose Topology
- **`frontend-gateway`** (`nginxinc/nginx-unprivileged:1.27.3-alpine`, port `8080`): Serves the Vite React/Three.js SPA and load-balances `/api/v1/` across `backend-a` and `backend-b`.
- **`backend-a` & `backend-b`** (`eclipse-temurin:21.0.5_11-jre-jammy`, shared image `crisisverse-backend:phase6f`): Independent JVM processes running Spring Boot `docker` profile.
- **`postgres-postgis`** (`postgis/postgis:16-3.4-alpine`): Authoritative PostgreSQL 16 + PostGIS 3.4 database with non-superuser runtime role `crisisverse_app`.
- **`redis-cache`** (`redis:7.4.12-alpine`): `allkeys-lru` application cache (`256mb`, non-persistent).
- **`redis-security`** (`redis:7.4.12-alpine`): `noeviction` distributed rate-limiting and JWT revocation store (`128mb`, AOF `everysec`).

```mermaid
flowchart LR
  User([Browser]) -->|:8080| GW[frontend-gateway / Nginx]
  GW -->|gateway_net| BA[backend-a :8080]
  GW -->|gateway_net| BB[backend-b :8080]
  BA -->|data_net internal| PG[(postgres-postgis)]
  BB -->|data_net internal| PG
  BA -->|data_net internal| RC[(redis-cache)]
  BB -->|data_net internal| RC
  BA -->|data_net internal| RS[(redis-security)]
  BB -->|data_net internal| RS
```
