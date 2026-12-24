# CrisisVerse AI — Concurrency & Database Integrity Report

## Verified Race Conditions (`ConcurrencyAndSecurityTests.java`)
1. **Simultaneous Save Updates (`4` threads, `If-Match: "rev-1"`):** Exactly `1` thread succeeded (`200 OK`), `3` threads were rejected with `409 Conflict` (`REVISION_CONFLICT`).
2. **Concurrent Duplicate Mission Completion (`4` threads):** Exactly `1` thread succeeded (`200 OK`), `3` threads were rejected with `409 Conflict` under `PESSIMISTIC_WRITE` locking.
3. **Concurrent Storage Quotas:** `StorageQuotaService.lockPlayerQuota` serializes per-player writes via `PlayerProfileRepository.findByUserIdForUpdate`.
4. **Refresh Token Rotation:** `AuthService` locks refresh token rows (`PESSIMISTIC_WRITE`) and revokes the entire `familyId` on reuse.
