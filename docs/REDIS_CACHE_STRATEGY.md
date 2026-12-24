# Redis Cache-Aside Strategy (`CacheKeys` & `CacheService`)

## Versioned Key Namespaces
- `crisisverse:v1:cache:missions:{catalogVersion}` — Mission catalog (`600s` TTL)
- `crisisverse:v1:cache:mission:{missionId}:{catalogVersion}` — Mission detail (`600s` TTL)
- `crisisverse:v1:cache:algorithms:{algorithmVersion}` — Algorithm descriptors (`1800s` TTL)
- `crisisverse:v1:cache:spatial:datasets:{datasetVersion}` — Spatial dataset metadata (`600s` TTL)
- `crisisverse:v1:cache:spatial:regions:{datasetId}:{datasetVersion}` — Region metadata (`600s` TTL)
- `crisisverse:v1:cache:spatial:nearby:{sha256}` — Canonical SHA-256 of `(datasetId, datasetVersion, lon, lat, radiusMeters, facilityType, availableOnly, limit)` (`60s` TTL)

## Stampede Protection & Serialization
- **Single-Flight Loading**: `CacheService` tracks `inFlight` `CompletableFuture`s per key within each backend instance so simultaneous misses execute only one database query.
- **TTL Jitter**: Bounded `+0..10%` jitter reduces synchronized cache expiration.
- **Safe Serialization**: Uses `StringRedisTemplate` + Jackson JSON; Java native `JdkSerializationRedisSerializer` is never enabled.
