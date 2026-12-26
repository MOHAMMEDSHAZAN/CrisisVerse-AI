CREATE TABLE IF NOT EXISTS championship_sessions (
    id UUID PRIMARY KEY,
    player_id UUID NOT NULL,
    scenario_id VARCHAR(64) NOT NULL,
    difficulty_level INT NOT NULL,
    match_seed BIGINT NOT NULL,
    opponent_type VARCHAR(64) NOT NULL,
    model_id VARCHAR(64),
    model_version VARCHAR(32),
    environment_version VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    human_score INT NOT NULL DEFAULT 0,
    ai_score INT NOT NULL DEFAULT 0,
    winner VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    mixed_policy BOOLEAN NOT NULL DEFAULT FALSE,
    verification_status VARCHAR(32) NOT NULL DEFAULT 'UNVERIFIED',
    replay_payload TEXT,
    created_at TIMESTAMP NOT NULL,
    completed_at TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_championship_player ON championship_sessions(player_id, created_at);
