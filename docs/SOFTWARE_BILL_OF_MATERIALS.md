# CrisisVerse AI — Software Bill of Materials (SBOM)

## 1. Automated CycloneDX Generation
The `Full-Stack Docker Compose, E2E & Trivy Security Scan` CI job generates CycloneDX JSON SBOMs for both application images and uploads them in `phase6f-compose-artifacts`:
- `artifacts/sbom/backend-cyclonedx.json` (`crisisverse-backend:phase6f`)
- `artifacts/sbom/frontend-cyclonedx.json` (`crisisverse-frontend-gateway:phase6f`)

## 2. Core Runtime Stack Inventory
- **Backend Runtime:** Eclipse Temurin OpenJDK `21.0.5_11` on Alpine Linux `3.21.2` (`apk upgrade --no-cache`)
- **Backend Framework:** Spring Boot `3.4.3`, Spring Security, Spring Data JPA, Flyway, JJWT, Bucket/Lua Redis rate limiter, JaCoCo `0.8.12`
- **Frontend Gateway:** React, TypeScript, Vite, Three.js / R3F / Drei, Zustand, Tailwind CSS served by `nginxinc/nginx-unprivileged:1.27.3-alpine`
- **Data Tier:** `postgis/postgis:16-3.4-alpine` (PostgreSQL `16.4` + PostGIS `3.4.3`), `redis:7.4.12-alpine` (dual isolated instances)
