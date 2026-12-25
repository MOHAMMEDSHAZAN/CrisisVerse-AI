# CrisisVerse AI — Phase 6G Test Report

**Last Updated:** 2026-12-25

## 1. Local Regression Verification (Windows — No Local Docker)
- **Backend (`.\mvnw.cmd clean verify`):** **39/39 tests passed** (`0` failures, `0` errors, `0` skipped); Local H2 JaCoCo: `72.4%` lines (`3467/4787`), `53.4%` branches (`956/1789`).
- **Frontend:** `typecheck` (`0` errors), `lint` (`0` warnings, `0` errors), `test:run` **50/50 passed** (including `phase6gSecurityRegression.test.ts`), `build` (`vite build`), `npm audit --omit=dev` (`0` vulnerabilities).
- **Preserved:** `backend/data/crisisverse-dev.mv.db` (`311,296` bytes) untouched; local Docker not installed.

## 2. GitHub Actions CI Verification (`ubuntu-latest`, 9 Jobs)
- **All 9 CI Jobs:** `frontend-ci`, `backend-ci`, `postgres-integration`, `postgis-integration`, `redis-integration`, `distributed-auth-integration`, `combined-backend-coverage`, `infrastructure-recovery`, `docker-compose-integration`.
- **Combined Backend JaCoCo (`51779413600`):** `4064/4787` lines (**`84.9%`**), `1103/1789` branches (**`61.7%`**).
- **DR Drill (`verify_phase6g_dr.mjs`):** `88,491 B` dump (`326 ms`), `1,361 ms` restore, `15.81 s` total recovery, `23/23` table counts + SHA-256 + PostGIS `SRID 4326` + `--revoke-sessions` verified.
- **Resilience & Concurrency (`verify_phase6g_recovery.mjs`):** All 7 resilience scenarios & 3 multi-container concurrency races passed (`0` 5xx).
- **Load Benchmark (`verify_phase6g_load.mjs`):** `0` 5xx across `1,456` requests (`1..50` concurrency); `138.6 RPS` @ 10 VUs (`0` 429) and `337.3 RPS` @ 50 VUs (`395` `429` rate limits) on 2 backends.
