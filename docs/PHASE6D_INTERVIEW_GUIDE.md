# Phase 6D Interview Guide: Redis Caching & Distributed Rate Limiting

1. **Why separate Cache Redis (`allkeys-lru`) from Security Redis (`noeviction`)?**
   - Logical Redis DB numbers (`SELECT 0` vs `SELECT 1`) share the same `maxmemory` pool; cache pressure in DB 0 can evict rate-limit keys in DB 1, bypassing brute-force protection. Separate instances enforce true memory and eviction isolation.
2. **Why use a Lua script with `redis.call('TIME')` for token-bucket rate limiting?**
   - Read-modify-write in Java has race conditions across instances and suffers from client clock skew. A Lua script executes atomically on the single-threaded Redis event loop using Redis's own clock.
3. **How do you prevent cache stampede without distributed locks?**
   - Intra-instance single-flight (`CompletableFuture` map per key) collapses concurrent misses inside each JVM, combined with bounded TTL jitter (`+0..10%`) to stagger expirations.
