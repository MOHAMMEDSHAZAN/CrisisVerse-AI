# CrisisVerse AI — Docker Compose Benchmarks (Phase 6F)

**Environment:** GitHub Actions Linux Runner (`ubuntu-latest`), Docker Engine `29.4.2`, Docker Compose `v5.1.3`  
**Workflow Run:** `51754438948` (Commit `5c1705b`)  
**Target Endpoint:** `GET /api/v1/auth/me` via Nginx reverse proxy (`http://localhost:8080`)  
**Images:** `crisisverse-backend:phase6f` (`544 MB`), `crisisverse-frontend-gateway:phase6f` (`74.4 MB`)

---

## 1. 2-Backend Load-Balanced vs. 1-Backend Failover Results

Measured by `tests/e2e/verify_compose_stack.mjs` (`artifacts/docker_benchmarks.json`):

| Topology | Concurrency | Requests | Median (ms) | P95 (ms) | P99 (ms) | Throughput (RPS) | Errors | Notes |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| 2 Backends (`backend-a` + `backend-b`) | 1 | 10 | 21.557 | 34.225 | 34.225 | 42.2 | 0 | Round-robin across both containers |
| 2 Backends (`backend-a` + `backend-b`) | 5 | 50 | 44.948 | 70.057 | 93.672 | 101.5 | 0 | Distributed across both containers |
| 2 Backends (`backend-a` + `backend-b`) | 10 | 100 | 61.160 | 93.662 | 96.599 | 153.3 | 0 | Zero errors |
| 2 Backends (`backend-a` + `backend-b`) | 25 | 250 | 78.199 | 157.463 | 206.190 | 279.7 | 161 | Security Redis `429 RATE_LIMIT_EXCEEDED` at burst concurrency |
| 1 Backend (`backend-b` after `stop backend-a`) | 1 | 10 | 11.942 | 5022.990 | 5022.990 | 0.5 | 0 | Initial request hit Nginx `proxy_connect_timeout 5s` / `max_fails=2` failover |
| 1 Backend (`backend-b` only) | 5 | 50 | 25.957 | 38.659 | 43.034 | 184.8 | 0 | Zero errors after upstream marked down |
| 1 Backend (`backend-b` only) | 10 | 100 | 25.270 | 48.622 | 5013.661 | 19.2 | 75 | Mix of `429` rate limits + `fail_timeout=10s` re-probe |
| 1 Backend (`backend-b` only) | 25 | 250 | 32.876 | 93.228 | 5022.981 | 48.6 | 220 | Rate-limited (`429`) + 10s upstream re-probe |

---

## 2. Observations & Engineering Notes
1. **Zero-Error Steady State:** With 2 backend instances behind Nginx, concurrency `1`, `5`, and `10` completed with `0` errors (`42.2`, `101.5`, and `153.3 RPS`).
2. **Distributed Rate Limiting:** At `25` concurrent VUs (`250` requests for the same authenticated user), Security Redis's atomic Lua token bucket (`AuthRateLimitingFilter`) enforced per-user quotas (`429 RATE_LIMIT_EXCEEDED`), which `verify_compose_stack.mjs` counts as non-200 errors.
3. **Passive Upstream Failover:** `nginx.conf` configures `max_fails=2 fail_timeout=10s` and `proxy_connect_timeout 5s`. Immediately after `docker compose stop backend-a`, the first probe hit the `5s` timeout (`5022.99 ms`) before failing over to `backend-b`, and every `10s` Nginx passively re-probed `backend-a` until `docker compose up -d --wait backend-a` restored it.
