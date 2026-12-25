# CrisisVerse AI — Infrastructure Resilience & Concurrency Report

**Execution:** GitHub Actions Run `51779413600` (`tests/e2e/verify_phase6g_recovery.mjs`)

---

## 1. Controlled Failure & Recovery Results

| Scenario | Observed Result | Recovery Time |
|---|---|---|
| Stop `backend-a` | `backend-b` served `/api/v1/auth/me` (`200`) | Immediate failover |
| Stop `backend-b` | `backend-a` served `/api/v1/auth/me` (`200`) | Immediate failover |
| Restart Nginx (`frontend-gateway`) | Recovered to `/api/v1/health` `200 UP` | `1,366 ms` (`readyWait=1,016 ms`) |
| Restart PostgreSQL (`postgres-postgis`) | Recovered; `/api/v1/auth/me` `200` | `2,071 ms` |
| Restart both `backend-a` & `backend-b` | Recovered to `/api/v1/health` `200 UP` | `23,821 ms` |
| Cache Redis `FLUSHALL` + stop/outage | Graceful DB fallback (`200` on `/campaign/missions`) | Zero downtime |
| Security Redis restart + stop/outage | Fail-closed `503` during outage; auto-recovered to `REDIS_DISTRIBUTED` | `5,237 ms` |

*(Limitation: Single-instance PostgreSQL and single-instance Redis are not HA-clustered; restarts cause brief unavailability.)*

## 2. Multi-Container Concurrency Results
- **Concurrent Refresh Rotation (4 parallel requests):** `[200, 401, 401, 401]` — `0` 5xx errors, single winner.
- **Concurrent Mission Completion (4 parallel requests):** `[409, 200, 409, 409]` — exactly `1` `200`, `0` duplicate XP/rewards.
- **Concurrent Logout + Revoke-All + Security Redis `FLUSHALL`:** `[204, 200]`, followed by `401` on `/auth/me` (PostgreSQL prevents session resurrection).
