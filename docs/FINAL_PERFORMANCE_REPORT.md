# CrisisVerse AI — Final Performance Report

**Version:** 1.0.0

## 1. Observed CI & Benchmark Evidence

All metrics below are taken directly from executed CI suites and benchmark scripts in this repository:

| Component | Metric / Observation | Source |
| :--- | :--- | :--- |
| **Multi-Backend Docker Compose (1 vs 2 Backends)** | 2-backend Nginx cluster achieved **153.3 RPS** at concurrency 10 with **0 errors**; 50-VU load benchmark verified in `Infrastructure Recovery & DR Drill` (`verify_phase6g_load.mjs`). | Phase 6F/6G CI |
| **PostGIS Spatial Queries** | Median **2.240 ms**, P95 **3.264 ms** across 1,000 synthetic facilities backed by 6 GiST spatial indexes (`V5`/`V11` migrations). | Phase 6C CI |
| **Frontend Bundle** | Code-split Vite chunks (`three-core`, `r3f-drei`, `ui-vendor`), `performanceBudget.ts` mobile budgets, `base: './'` for CDN/Pages/Android compatibility. | Phase 11–12 |
| **DR Backup & Restore** | Automated PostgreSQL + PostGIS `pg_dump` / SHA-256 verification / isolated restore + revoked-session preservation verified in `verify_phase6g_dr.mjs`. | Phase 6G CI |

## 2. Database & Cache Optimizations

- **Flyway `V11__performance_indexes_and_audit.sql`** adds composite indexes for mission sessions, cloud saves, and spatial lookups.
- **Dual Redis Isolation:** `redis-cache` (`allkeys-lru`) handles high-throughput cache-aside optimization/spatial reads without evicting security keys stored in `redis-security` (`noeviction` + AOF).
