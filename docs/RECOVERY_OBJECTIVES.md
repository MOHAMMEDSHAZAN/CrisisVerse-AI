# CrisisVerse AI — Recovery Objectives (RPO & RTO)

## 1. Proposed Objectives vs. Actual Measured Results
*(Clearly distinguishing proposed operational targets from CI-measured synthetic drill timings.)*

| Metric | Proposed Target | Actual Measured (CI Drill `51779413600`) | Notes / Limitations |
|---|---|---|---|
| **RTO (Recovery Time Objective)** | `<= 15 minutes` (cold restore + app readiness) | **`15.81 seconds`** (`1,361 ms` restore + `1,962 ms` verify + `12,489 ms` backend ready) | Measured on small synthetic dataset (`88.5 KB` dump) in `ubuntu-latest` runner; production RTO scales with DB size |
| **RPO (Recovery Point Objective)** | `<= 6 hours` (scheduled `pg_dump` every 6h) | **Up to backup interval** (non-zero data loss between `pg_dump` runs) | Continuous WAL/PITR archiving is not yet configured; transactions between dumps would be lost on total volume loss |

## 2. Recommended Backup Cadence & Policy
- Run `backup-postgres.sh` every `6 hours` with `RETENTION_COUNT=28` (7 days) to off-host encrypted storage.
- Always pass `--revoke-sessions` when restoring from an older point-in-time snapshot so post-backup revocations cannot be bypassed.
