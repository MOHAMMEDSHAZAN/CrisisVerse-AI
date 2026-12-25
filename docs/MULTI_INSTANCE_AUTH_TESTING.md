# Multi-Instance Auth Testing (`MultiInstanceDistributedAuthIT`)

## Exact Topology
- **Two independently configured Spring Boot `ServletWebServerApplicationContext` HTTP server contexts** (`Instance A` and `Instance B`) running on separate random ports inside one test JVM, sharing:
  - `postgres:16-alpine` (Testcontainers)
  - Cache `redis:7.4-alpine` (`allkeys-lru`)
  - Security `redis:7.4-alpine` (`noeviction`)
- Real `java.net.http.HttpClient` requests verify cross-instance login, refresh, logout revocation, Redis `FLUSHALL` durable DB recovery, `revoke-all`, and `503` fail-closed outage handling.
