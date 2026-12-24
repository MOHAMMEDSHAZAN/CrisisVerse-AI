# CrisisVerse AI — Persistence & Compression Benchmarks

> **Environment:** Local Windows development host, Eclipse Temurin Java `21.0.13.1`, Spring Boot `3.4.3`, H2 file-backed database (`./data/crisisverse-dev`), single-request HTTP over `localhost:8080`. These local development measurements are not production scalability guarantees.

## Measured Latencies & GZIP Compression Ratios

| Operation | Uncompressed Size | Compressed Size (GZIP) | Size Reduction | Measured Latency |
| :--- | :--- | :--- | :--- | :--- |
| Save Creation (`POST /api/v1/saves`) | `1,816` bytes | `516` bytes | `71.6%` | `149.51 ms` |
| Save Retrieval (`GET /api/v1/saves/{saveId}`) | `1,816` bytes | `516` bytes | `71.6%` | `44.01 ms` |
| Replay Upload + 5 Checkpoints (`POST /api/v1/replays`) | `10,020` bytes | `793` bytes | `92.1%` | `72.93 ms` |
| Replay Retrieval (`GET /api/v1/replays/{replayId}`) | `10,020` bytes | `793` bytes | `92.1%` | `18.40 ms` |
| Alternate Timeline Retrieval (`GET /api/v1/timelines/{id}`) | — | — | — | `15.18 ms` |

*Sample: Representative `VersionedSavePayload` (v3, 20 units) and `MissionRecording` (v1, 5 snapshots) payloads measured end-to-end via PowerShell `Invoke-RestMethod` + `System.Diagnostics.Stopwatch`.*
