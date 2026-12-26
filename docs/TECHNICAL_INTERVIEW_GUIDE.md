# CrisisVerse AI — Technical Interview Guide

## 1. System Design Talking Points

- **Why dual isolated Redis instances (`redis-cache` vs `redis-security`)?**  
  Mixing volatile cache entries with JWT revocation keys under a single `allkeys-lru` eviction policy risks silently evicting revoked `jti` tokens under memory pressure, reopening revoked sessions. Separating `redis-cache` (`allkeys-lru`) from `redis-security` (`noeviction` + AOF persistence) eliminates that failure mode.
- **Why keep `heuristic-urgency-dispatch-v1` as the default AI policy instead of forcing neural RL?**  
  In Phase 7D/7E evaluation, the 50,000-step MaskablePPO model regressed on Level 4 holdout scenarios (`16.63%` rescue) compared to the Strategic Heuristic (`89.80%` rescue). Keeping a measurable acceptance gate and deterministic circuit-breaker fallback demonstrates production ML discipline over hype.
- **How does deterministic replay and Alternate Timelines work?**  
  The simulation engine records seeded commands and events at fixed timesteps with state checksums (`checksum.ts`). Rewinding to a checkpoint and injecting a different player command creates a deterministic branching timeline without mutating the original recording.
- **How do two stateless Spring Boot backends handle immediate logout across instances?**  
  `Sign Out Other Sessions` / `Sign Out All` revokes refresh token families in PostgreSQL, increments `UserAccount.securityVersion`, and writes the revoked `jti` + minimum valid `securityVersion` into `redis-security`. Every backend's `JwtAuthenticationFilter` checks Redis before accepting a JWT.
