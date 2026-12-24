# CrisisVerse AI — Threat Model (STRIDE / OWASP)

| Actor / Asset | Threat | Mitigation |
| :--- | :--- | :--- |
| **Guest Player** | Attempting to access `/api/v1/saves/**`, `/players/**`, `/optimization/**` | Deny-by-default Spring Security (`401 Unauthorized`), local-only guest storage |
| **Authenticated Player** | IDOR: manipulating `saveId`, `sessionId`, `replayId`, `timelineId` to read/modify another player's data | Service-layer ownership checks (`userId` derived from validated JWT `AuthenticatedPrincipal`, never from request body) -> `403 Forbidden` |
| **Authenticated Player** | Privilege escalation (`role: "ADMIN"` during registration or XP/achievement manipulation) | `RegisterRequest` has no role field (hardcoded `PLAYER`); client mission outcomes stored as `UNVERIFIED` (`XP = 0`) |
| **Malicious Client** | Refresh token theft/replay after rotation | Opaque `SecureRandom` refresh token stored as SHA-256 hash; reuse revokes entire `familyId` under `PESSIMISTIC_WRITE` |
| **Malicious Client** | Decompression bomb / oversized / deeply nested JSON upload | Jackson `maxNestingDepth=64`, `2 MiB` uncompressed limit, bounded `GZIPInputStream` counter + SHA-256 verification |
| **Malicious Client** | CPU/Memory DoS on Optimization APIs | Pre-allocation dimension bounds (`12,000` nodes, `100x100` matrix, `50,000` knapsack cap), `Semaphore(16)`, per-user rate limit |
