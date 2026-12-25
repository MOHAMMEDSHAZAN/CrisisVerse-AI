# Phase 6E Authentication & Revocation Benchmarks

## Environment & Topology
- **Runner**: GitHub Actions `ubuntu-latest` (`Distributed Multi-Instance Auth Integration`, run `51737791103`)
- **Servers**: Two independent Spring Boot `ServletWebServerApplicationContext` HTTP servers (`A=45563`, `B=43771`) in one test JVM
- **Backing Stores**: `postgres:16-alpine`, Cache `redis:7.4-alpine`, Security `redis:7.4-alpine` (`noeviction`)
- **Workload**: Authenticated `GET /api/v1/auth/me` across both instances with full JWT signature/claims, Security Redis `MGET` (`revoked-jti`, `revoked-sid`, `user-secver`), and authoritative PostgreSQL `user_accounts` + `auth_sessions` validation

## Measured Results (`MultiInstanceDistributedAuthIT`)
| Concurrency | Requests | Median (ms) | P95 (ms) | P99 (ms) | Throughput (RPS) | Error Rate |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 4 | `19.433` | `21.068` | `21.068` | `50.8` | `0%` |
| 5 | 20 | `32.360` | `45.482` | `46.710` | `141.3` | `0%` |
| 10 | 40 | `52.086` | `71.492` | `90.598` | `168.2` | `0%` |
| 25 | 100 | `101.472` | `149.625` | `165.625` | `225.6` | `0%` |

*Limitations: Measured on a single GitHub Actions runner with Testcontainers loopback networking and small sample counts; reflects correctness-first DB+Redis validation.*
