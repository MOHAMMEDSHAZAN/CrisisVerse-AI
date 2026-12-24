# Phase 6D Test & Verification Report

## 1. Local Verification (H2 & Frontend)
- **Backend (`.\mvnw.cmd clean verify`)**: **36/36 tests passed** (`0` failures, `0` errors, `0` skipped), including `Phase6dLocalUnitTests` (`3/3`).
  - **JaCoCo Coverage**: **72.6%** lines (`3168/4362`), **54.1%** branches (`870/1607`).
- **Frontend (`npm run format:check; typecheck; lint; test:run; build`)**:
  - `tsc -b --noEmit`: **0 errors**
  - `oxlint`: **0 errors, 0 warnings**
  - `vitest run`: **9 test files, 45/45 tests passed** (including `phase6dRedis.test.ts`)
  - `vite build`: **Succeeded**
  - `prettier --check`: **All matched files pass**

## 2. Remote GitHub Actions CI (`51640278470` on PR #3)
- **`frontend-ci`**: **PASS** (`30s`)
- **`backend-ci`**: **PASS** (`53s`)
- **`postgres-integration`**: **PASS** (`56s`)
- **`PostGIS Spatial Integration (Testcontainers)`**: **PASS** (`48s`)
- **`Redis Cache & Rate Limiter Integration (Testcontainers)`**: **PASS** (`56s`, `2/2` ITs passed against `redis:7.4-alpine` `7.4.12`):
  - `RedisCacheIntegrationIT`: Verified `REDIS_DISTRIBUTED` status, mission catalog cache miss/hit/eviction, 10-thread single-flight stampede protection (`1` DB load), TTL expiration, `1.480 ms` median / `2.003 ms` P95 cached reads, and DB fallback when `CACHE_REDIS` stops.
  - `RedisRateLimiterIntegrationIT`: Verified two independent `RedisRateLimiter` clients sharing `SECURITY_REDIS`, 20-thread atomic Lua concurrency (`5/20` allowed on capacity-5 bucket), user/endpoint isolation, `1.109 ms` median / `1.594 ms` P95 latency, and fail-closed `REDIS_UNAVAILABLE` (`503`) when `SECURITY_REDIS` stops.
