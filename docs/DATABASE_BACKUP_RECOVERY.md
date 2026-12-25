# CrisisVerse AI — PostgreSQL Backup & Recovery Guide

**Scripts Location:** `infrastructure/scripts/`  
**Backup Format:** PostgreSQL Custom Format (`pg_dump -Fc --no-owner --no-privileges`)

---

## 1. Utilities
1. **`infrastructure/scripts/backup-postgres.sh`**:
   - Reads credentials via `PGPASSWORD` (never logged or echoed).
   - Writes timestamped `<db>_<YYYYMMDDTHHMMSSZ>.dump` with overwrite protection (`mv -n`), `.sha256` checksum, and `.meta.json` (PostgreSQL server version, duration, size, SHA-256).
   - Enforces `BACKUP_TIMEOUT_SEC` (default `300s`) and prunes older dumps beyond `RETENTION_COUNT` (default `7`).
2. **`infrastructure/scripts/verify-backup.sh`**:
   - Validates `.sha256`, `.meta.json`, and `pg_restore --list` TOC entry count.
3. **`infrastructure/scripts/restore-postgres.sh`**:
   - Refuses to overwrite `SOURCE_DB` unless `--allow-overwrite` is passed.
   - Creates clean target DB, enables `postgis`, filters out `EXTENSION.*postgis` and `TABLE DATA public spatial_ref_sys` via `pg_restore --list` + `--use-list`, restores with `--exit-on-error --role=<APP_DB_USER>`, and grants privileges.
   - **Post-Restore Session Policy (`--revoke-sessions`):** Marks all restored `ACTIVE` rows in `auth_sessions` as `REVOKED` (`POST_RESTORE_POLICY`) and increments `user_accounts.security_version` so older backups cannot resurrect sessions revoked after the backup was taken.
