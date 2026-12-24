# CrisisVerse AI — Storage Security & Quotas

## Ownership & Access Control
- All `/api/v1/saves/**`, `/api/v1/replays/**`, `/api/v1/timelines/**`, and `/api/v1/storage/usage` endpoints require a valid Bearer JWT (`AuthenticatedPrincipal`).
- Ownership is enforced at the service layer (`userId` derived strictly from JWT, never from client request bodies). Cross-account reads, updates, deletes, or parent references return `403 Forbidden`.

## Payload & Decompression Hardening
- **Strict JSON:** `PersistencePayloadService` enforces Jackson `StreamReadConstraints` (`maxNestingDepth = 64`, `ALLOW_NON_NUMERIC_NUMBERS = false`) and rejects malformed or non-object payloads.
- **No Unsafe Deserialization:** Only Jackson `JsonNode` tree parsing is used; Java `ObjectInputStream` is never used.
- **Decompression Bomb Protection:** `GZIPInputStream` reads through a bounded byte counter (`maxUncompressedBytes`) and verifies the SHA-256 digest on every read.

## Per-Player Quotas (`GET /api/v1/storage/usage`)
- `maxManualSaves`: `10` | `maxAutosaves`: `1` | `maxRevisionsPerSave`: `5`
- `maxReplays`: `30` | `maxTimelines`: `30` | `maxCheckpointsPerReplay`: `60`
- `maxSavePayloadBytes`: `2 MiB` | `maxReplayPayloadBytes`: `2 MiB` | `maxTimelinePayloadBytes`: `2 MiB`
- `maxTotalPlayerStorageBytes`: `50 MiB` (`52,428,800` bytes uncompressed across all 5 tables)
- Concurrent quota checks lock `player_profiles` (`PESSIMISTIC_WRITE`) and sum `uncompressed_size_bytes` in SQL without loading `BYTEA` blobs into memory.
