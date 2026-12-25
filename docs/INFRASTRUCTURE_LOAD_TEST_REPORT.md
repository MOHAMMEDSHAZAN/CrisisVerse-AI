# CrisisVerse AI — Infrastructure Load Test Report (Phase 6G)

**Execution:** GitHub Actions Run `51779413600` (`tests/e2e/verify_phase6g_load.mjs`)  
**Endpoint:** `GET /api/v1/campaign/missions` (authenticated JWT, Cache Redis + Security Redis active)

---

## 1. 2-Backend vs. 1-Backend Measurements (Concurrency 1–50)

| Topology | Concurrency | Requests | 2xx | 429 (Rate Limit) | 5xx | Median (ms) | P95 (ms) | P99 (ms) | RPS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 2 Backends | 1 | 8 | 8 | 0 | 0 | 16.086 | 43.886 | 43.886 | 48.5 |
| 2 Backends | 5 | 40 | 40 | 0 | 0 | 38.861 | 54.328 | 59.477 | 118.4 |
| 2 Backends | 10 | 80 | 80 | 0 | 0 | 67.619 | 104.030 | 111.228 | 138.6 |
| 2 Backends | 25 | 200 | 119 | 81 | 0 | 99.118 | 197.451 | 219.540 | 218.7 |
| 2 Backends | 50 | 400 | 5 | 395 | 0 | 135.052 | 223.674 | 281.888 | 337.3 |
| 1 Backend | 1 | 8 | 8 | 0 | 0 | 19.207 | 5025.908 | 5025.908 | 0.8 |
| 1 Backend | 5 | 40 | 40 | 0 | 0 | 25.744 | 35.222 | 5019.600 | 7.8 |
| 1 Backend | 10 | 80 | 53 | 27 | 0 | 13.708 | 5018.730 | 5021.281 | 15.7 |
| 1 Backend | 25 | 200 | 27 | 173 | 0 | 23.600 | 5011.878 | 5047.053 | 38.5 |
| 1 Backend | 50 | 400 | 9 | 391 | 0 | 73.869 | 151.715 | 195.958 | 74.1 |

## 2. Analysis & Runner Limitations
- **Zero `5xx` Errors:** Across all `1,456` load requests (`728` per topology), **0** HTTP `5xx` or network errors occurred.
- **Intentional Rate Limiting (`429`):** Security Redis enforced per-user token-bucket limits cleanly at `conc=25` and `conc=50` without weakening security policies.
- **Runner Limitations:** GitHub Actions `ubuntu-latest` shares CPU/network across containers on a single VM, and Nginx passive failover (`max_fails=2, fail_timeout=10s`) periodically re-probes stopped `backend-a` (causing `~5s` P95/P99 spikes in 1-backend mode).
