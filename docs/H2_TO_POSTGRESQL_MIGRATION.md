# CrisisVerse AI — H2-to-PostgreSQL Migration Strategy (`H2ToPostgresMigrator`)

## Design
`com.crisisverse.migration.H2ToPostgresMigrator` performs a transactional JDBC migration from H2 to PostgreSQL in strict foreign-key dependency order (`user_accounts` -> `player_profiles` -> `campaign_missions`/`achievements` -> `player_campaign_progress` -> `mission_sessions` -> `player_achievements`/`progression_events` -> `saved_games`/`save_game_versions` -> `replay_recordings`/`replay_checkpoints` -> `alternate_timelines` roots-then-children).

## Security & Verification
- **Dry-Run Mode:** Counts source and target tables without mutating PostgreSQL.
- **Cutover Policy:** `refresh_tokens` are intentionally excluded so users re-authenticate after database cutover. Plaintext passwords are never exported.
- **Integrity Checks:** Verifies exact source vs target row counts and compares `content_hash` (SHA-256) for every binary payload across saves, versions, replays, checkpoints, and timelines.
- **Local Status:** Actual local `backend/data/crisisverse-dev.mv.db` migration remains **pending** until a local or private PostgreSQL instance is provisioned; synthetic H2-to-PostgreSQL migration is verified in CI via `PostgresIntegrationIT`.
