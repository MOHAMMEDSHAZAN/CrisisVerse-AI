# CrisisVerse AI — Disaster Recovery Test Report (Phase 6G)

**Execution:** GitHub Actions `Infrastructure Recovery & DR Drill` (Run `51779413600`, Commit `0689a9e`)  
**Script:** `tests/e2e/verify_phase6g_dr.mjs`

---

## 1. Measured Backup & Restore Metrics
- **Backup File Size:** `88,491` bytes (`crisisverse_20261225T114347Z.dump`)
- **Backup Duration (`pg_dump -Fc`):** `326 ms`
- **Verification (`verify-backup.sh`):** `PASS` (`147` TOC entries, SHA-256 verified)
- **Restore Duration (`restore-postgres.sh` → `crisisverse_restored`):** `1,361 ms`
- **Integrity Verification Duration:** `1,962 ms`
- **Isolated Backend Restart & Readiness Duration (`dr-restored-backend`):** `12,489 ms`
- **Total Measured Recovery Time:** `15,812 ms` (`15.81 s`)

## 2. Verified Data & Security Integrity
- **Exact Row Counts (23/23 tables matched):** `user_accounts=2`, `player_profiles=2`, `campaign_missions=5`, `mission_sessions=1`, `player_campaign_progress=1`, `achievements=8`, `saved_games=1`, `save_game_versions=1`, `replay_recordings=1`, `replay_checkpoints=1`, `alternate_timelines=1`, `auth_sessions=2`, `revoked_access_tokens=1`, `auth_security_events=3`, `spatial_datasets=1`, `spatial_regions=1`, `spatial_road_nodes=9`, `spatial_road_segments=12`, `spatial_facilities=5`, `spatial_disaster_zones=1`, `flyway_schema_history=6`.
- **Checksums & Credentials:** `user_accounts.password_hash`, `saved_games.content_hash`, and `replay_recordings.content_hash` matched byte-for-byte.
- **PostGIS & Indexing:** `PostGIS_Full_Version()` verified; `5/5` `spatial_facilities` preserved `SRID 4326`; `6/6` GiST spatial indexes preserved.
- **API & Revocation Verification:** Isolated backend connected to `crisisverse_restored` served login (`200`), saved game (`200`), and nearby PostGIS query (`200`), while previously revoked User 2 JWT returned `401`.
- **Post-Restore Session Policy (`--revoke-sessions`):** Verified `0` `ACTIVE` rows in `auth_sessions` on `crisisverse_restored_policy`.
