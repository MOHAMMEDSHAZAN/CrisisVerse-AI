# CrisisVerse AI — Final Security Audit (Phase 6G)

**Audit Date:** 2026-12-25  
**Scope:** Container Images, Dependencies, Authentication/CSRF, Secrets, CI Permissions

---

## 1. Container & Dependency Remediation
- **Backend Image Optimization & CVE Remediation:** Switched `backend/Dockerfile` runtime from `eclipse-temurin:21.0.5_11-jre-jammy` (`544 MB`, `21` OS HIGH CVEs) to `eclipse-temurin:21.0.5_11-jre-alpine` with `apk upgrade --no-cache` (`457 MB`, **`0` OS HIGH/CRITICAL CVEs**).
- **Frontend Production Dependencies (`npm audit --omit=dev`):** **`0` vulnerabilities** verified locally and in `frontend-ci`.
- **Remaining Unresolved Findings:** `crisisverse-backend:phase6f` Java/Maven JARs report `60` (`44 HIGH, 16 CRITICAL`) transitive CVEs in Trivy `0.57.1` (bound to Spring Boot `3.4.3` BOM); `crisisverse-frontend-gateway:phase6f` (`nginxinc/nginx-unprivileged:1.27.3-alpine`) reports `40` (`37 HIGH, 3 CRITICAL`); `postgis/postgis:16-3.4-alpine` reports `44 + 64`; `redis:7.4.12-alpine` reports `13` (`0 CRITICAL`). Upgrading to Spring Boot `3.5.x`/`3.4.x` patch releases and newer `nginx-unprivileged` tags is scheduled for post-v0.6.0 maintenance.

## 2. Authentication & CSRF Security Audit
- Audited `apiClient.ts`: restricted automatic single-retry on HTTP `403` strictly to `/auth/refresh` and `/auth/logout` (with `retryOnCsrfForbidden: false` guard preventing infinite loops and `problem.title !== 'ACCOUNT_DISABLED'` check preventing retry on disabled accounts).
- Verified with `phase6gSecurityRegression.test.ts` (`3/3 PASS`) and `Phase6fCsrfRegressionTests.java`.

## 3. Secrets & CI Supply-Chain Audit
- `git ls-files` confirmed **zero** `.env`, `.mv.db`, `.dump`, `.pem`, `.key`, or `.p12` files tracked.
- `.gitignore` excludes `backups/`, `*.dump`, `*.dump.sha256`, `artifacts/`, `.env.ci`, and `backend/data/`.
- `.github/workflows/ci.yml` enforces top-level `permissions: { contents: read }` and ephemeral `openssl rand` CI secrets.
