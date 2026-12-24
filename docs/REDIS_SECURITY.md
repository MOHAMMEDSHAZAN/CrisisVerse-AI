# Redis Security Controls

- **Authentication & Network**: Both Redis templates require `requirepass` when configured and are never bound to public interfaces.
- **No Raw PII in Redis Keys**: Authenticated identities use `u_<sha256(userId)>` and unauthenticated clients use `ip_<sha256(remoteAddr)>`. Arbitrary `X-Forwarded-For` headers are ignored unless `crisisverse.security.trust-proxy=true`.
- **Bounded Key Cardinality**: `RateLimitPolicyRegistry` maps all routes into 15 fixed groups, and every bucket key sets `EXPIRE`.
- **Private Data Exclusion**: JWTs, refresh tokens, password hashes, raw save payloads, and private replay recordings are never cached in Redis.
- **No Unsafe Deserialization**: Uses `StringRedisTemplate` + Jackson JSON only.
