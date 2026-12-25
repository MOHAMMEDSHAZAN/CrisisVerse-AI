# CrisisVerse AI — Phase 6F Test Report

**Last Updated:** 2026-12-25  
**GitHub Actions Run:** `51754438948` (All 7 jobs **PASSED**)

---

## 1. Local Verification (Windows Workstation — No Local Docker)
Local `backend/data/crisisverse-dev.mv.db` (`311,296` bytes) was preserved untouched; local Docker Desktop was **NOT** installed or executed.

| Suite | Command | Result | Coverage / Notes |
|---|---|---|---|
| Backend (H2 In-Memory) | `.\mvnw.cmd clean verify` | **39/39 PASS** (`0` failures, `0` errors, `0` skipped) | JaCoCo: `3467/4787` lines (`72.4%`), `956/1789` branches (`53.4%`); includes new `Phase6fCsrfRegressionTests` |
| Frontend Typecheck | `npm run typecheck` | **PASS** | `tsc -b --noEmit` (`0` errors) |
| Frontend Lint | `npm run lint` | **PASS** | `oxlint` (`0` warnings, `0` errors across 69 files) |
| Frontend Unit/Integration | `npm run test:run` | **47/47 PASS** (10 files) | Vitest `v5.1.2` |
| Frontend Build | `npm run build` | **PASS** | `tsc -b && vite build` (`1.77 s`) |
| Frontend Format Check | `npm run format:check` | **PASS on CI Linux** | Local Windows CRLF checkout flagged 7 pre-existing files; `apiClient.ts` formatted cleanly and `frontend-ci` passed on Linux |

---

## 2. GitHub Actions CI Verification (`51754438948`, `ubuntu-latest`)

| Job | Status | Duration | Scope |
|---|---|---|---|
| `frontend-ci` | **PASS** | 31s | Prettier, TypeScript, oxlint, 47 Vitest tests, Vite build, `npm audit --omit=dev --audit-level=high` |
| `backend-ci` | **PASS** | 51s | Maven `./mvnw clean verify` (39 H2 tests) + JaCoCo upload |
| `postgres-integration` | **PASS** | 39s | PostgreSQL 16 Testcontainers integration suite |
| `PostGIS Spatial Integration (Testcontainers)` | **PASS** | 45s | PostGIS 3.4.3 Testcontainers spatial suite |
| `Redis Cache & Rate Limiter Integration (Testcontainers)` | **PASS** | 44s | Redis 7.4.12 Testcontainers cache & rate-limit suite |
| `Distributed Multi-Instance Auth Integration (PostgreSQL + Redis)` | **PASS** | 54s | Multi-instance auth, revocation, and JaCoCo upload |
| `Full-Stack Docker Compose, E2E & Trivy Security Scan` | **PASS** | 6m5s | 6-container Compose stack, `verify_compose_stack.mjs`, `verify_phase6f.mjs` (`6/6 PASS`), Trivy scans |

---

## 3. Multi-Container Verification Summary (`verify_compose_stack.mjs`)
- Verified distinct container hostnames for `backend-a` and `backend-b`.
- Verified Nginx blocks external `/actuator/*` (`403`).
- Verified same-origin `register` (`201`), PostGIS nearby query (`200`), Cloud Save (`201`), and concurrent `ETag`/`If-Match` optimistic locking (`1` `200`, `3` `409/412`).
- Verified Nginx round-robin load balancing across `backend-a` and `backend-b`, graceful failover when `backend-a` stops, and persistence across `postgres-postgis` + `backend-a` + `backend-b` restarts.
- Verified CSRF negative cases (missing/mismatched CSRF `403`), refresh rotation (`200`), logout (`204`, clears `cv_refresh_token`), and immediate `401` rejection.
- Verified Redis Cache outage graceful DB fallback (`200`) and Security Redis outage fail-closed (`503`) with automatic recovery.
