# Redis Distributed Architecture (Phase 6D)

## Isolation Principle
CrisisVerse AI separates **Application Caching** and **Security-Critical Rate Limiting** into two independent `LettuceConnectionFactory` + `StringRedisTemplate` instances (`RedisInfrastructureManager`):
1. **Cache Redis (`redis-cache.conf`)**: `allkeys-lru` eviction policy, non-persistent, safe to lose or evict because PostgreSQL/PostGIS is authoritative.
2. **Security Redis (`redis-security.conf`)**: `noeviction` eviction policy, AOF persistence (`appendfsync everysec`), so ordinary cache pressure can never evict rate-limit buckets.

```mermaid
flowchart LR
  Client --> Filter["AuthRateLimitingFilter (API Rate Limiter)"]
  Filter -->|Atomic Lua Token Bucket| SecRedis["Security Redis (noeviction)"]
  Filter -->|Local Dev H2| Mem["InMemoryRateLimiter"]
  Controller --> Service["Campaign / Optimization / Spatial"]
  Service -->|Cache-Aside + Single-Flight| CacheRedis["Cache Redis (allkeys-lru)"]
  Service -->|Miss / Fallback| DB["PostgreSQL / PostGIS / H2"]
```
