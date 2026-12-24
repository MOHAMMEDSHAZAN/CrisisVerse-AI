# Redis Performance Benchmarks (Phase 6D)

## Environment
- **Runner**: GitHub Actions `ubuntu-latest` (`Redis Cache & Rate Limiter Integration (Testcontainers)`, run `51640278470`)
- **Redis Image**: `redis:7.4-alpine` (measured `redis_version=7.4.12`) via Testcontainers `1.21.4`
- **Client**: Spring Data Redis + Lettuce pooling (`maxTotal=16`, `maxIdle=8`, `commandTimeout=1500ms`)

## Measured Results
| Workload | Samples | Median Latency | P95 Latency | Notes |
|---|---:|---:|---:|---|
| Cached Mission Catalog (`CampaignService.listMissions`) | 25 | `1.480 ms` | `2.003 ms` | `REDIS_DISTRIBUTED` cache-aside hit |
| Atomic Lua Rate Limiter (`RedisRateLimiter`) | 15 | `1.109 ms` | `1.594 ms` | Dedicated Security Redis (`noeviction`) |

## Limitations
- Benchmarks ran on a single-host GitHub Actions Linux runner with Testcontainers loopback networking, not multi-AZ production hardware.
- Component-level cross-instance rate limiting was verified with two independent `RedisInfrastructureManager` + `RedisRateLimiter` clients sharing `SECURITY_REDIS` (not two separate JVM HTTP servers).
