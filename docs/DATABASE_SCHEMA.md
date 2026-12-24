# CrisisVerse AI — Database Schema (Flyway V1 + V2 + V3)

## Migrations
- `V1__auth_schema.sql`: `user_accounts`, `refresh_tokens`
- `V2__player_campaign_mission_schema.sql`: `player_profiles`, `campaign_missions`, `player_campaign_progress`, `mission_sessions`, `achievements`, `player_achievements`, `progression_events`
- `V3__save_replay_timeline_schema.sql`: `saved_games`, `save_game_versions`, `replay_recordings`, `replay_checkpoints`, `alternate_timelines`

```mermaid
erDiagram
    user_accounts ||--|| player_profiles : has
    user_accounts ||--o{ refresh_tokens : owns
    user_accounts ||--o{ mission_sessions : plays
    user_accounts ||--o{ saved_games : owns
    user_accounts ||--o{ replay_recordings : owns
    user_accounts ||--o{ alternate_timelines : owns
    saved_games ||--o{ save_game_versions : archives
    replay_recordings ||--o{ replay_checkpoints : contains
    replay_recordings ||--o{ alternate_timelines : branches
    replay_checkpoints ||--o{ alternate_timelines : originates
    alternate_timelines ||--o{ alternate_timelines : nests
```
