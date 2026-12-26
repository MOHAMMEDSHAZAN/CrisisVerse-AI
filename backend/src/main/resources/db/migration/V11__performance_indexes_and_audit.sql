CREATE INDEX IF NOT EXISTS idx_mp_events_actor ON multiplayer_match_events(actor_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_verified_results_mode_score ON verified_match_results(mode, final_score);
CREATE INDEX IF NOT EXISTS idx_ai_audit_player_time ON ai_decision_audits(player_id, created_at);
CREATE INDEX IF NOT EXISTS idx_championship_player_time ON championship_sessions(player_id, created_at);
