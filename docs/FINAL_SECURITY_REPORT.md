# CrisisVerse AI — Final Security Report

**Version:** 1.0.0

## 1. Implemented Security Controls

1. **Authentication & Session Integrity**
   - BCrypt password hashing (`UserAccount`).
   - Short-lived JWT access tokens (`jti` UUID claim) + `HttpOnly`, `SameSite=Lax` refresh token cookies (`cv_refresh_token`).
   - Refresh token rotation with family-wide reuse detection and revocation.
   - Immediate distributed JWT revocation via `redis-security` (`AOF` persistence) + account `securityVersion` bump on `Sign Out Other Sessions` and `Sign Out All`.
   - Tested across 2 independent backend instances in `MultiInstanceDistributedAuthIT`.

2. **Transport, Edge & API Protection**
   - CSRF protection via `CookieCsrfTokenRepository` (`XSRF-TOKEN` cookie / `X-XSRF-TOKEN` header).
   - Strict CORS origin allow-listing (`CORS_ALLOWED_ORIGINS`).
   - Atomic Redis Lua token-bucket rate limiting across 15 endpoint groups (`RedisRateLimiterIntegrationIT`).
   - Role-based access control (`PLAYER`, `ADMIN`) and strict ownership checks on saves, replays, timelines, and multiplayer matches.
   - Parameterized JPA/Flyway queries (V1–V11); zero raw string-concatenated SQL.

3. **Container, Dependency & Secret Hygiene**
   - Ephemeral secrets generated per CI run (`.env.ci`), never committed to Git.
   - Local H2 database (`backend/data/crisisverse-dev.mv.db`), `.env` files, and `.vscode/settings.json` excluded from Git commits.
   - Automated `npm audit --omit=dev --audit-level=high` in `frontend-ci`.
   - Automated Trivy container vulnerability scanning (`aquasec/trivy:0.57.1`) and CycloneDX SBOM generation for backend, frontend-gateway, ai-engine, postgis, and redis images.
   - Android WebView hardened with `WebViewAssetLoader` and `allowFileAccess = false`.
