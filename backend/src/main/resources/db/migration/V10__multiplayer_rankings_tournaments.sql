CREATE TABLE IF NOT EXISTS multiplayer_rooms (
    id VARCHAR(36) PRIMARY KEY,
    room_code VARCHAR(16) NOT NULL UNIQUE,
    owner_user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    mode VARCHAR(30) NOT NULL,
    scenario_id VARCHAR(64) NOT NULL,
    dataset_id VARCHAR(64) NOT NULL,
    graph_version VARCHAR(32) NOT NULL,
    max_players INTEGER NOT NULL CHECK (max_players BETWEEN 2 AND 4),
    is_private BOOLEAN NOT NULL DEFAULT FALSE,
    invite_code VARCHAR(24),
    status VARCHAR(24) NOT NULL,
    server_tick INTEGER NOT NULL DEFAULT 0,
    resources_remaining INTEGER NOT NULL DEFAULT 100,
    rescued_population INTEGER NOT NULL DEFAULT 0,
    casualties INTEGER NOT NULL DEFAULT 0,
    state_checksum VARCHAR(64) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS multiplayer_participants (
    id VARCHAR(36) PRIMARY KEY,
    room_id VARCHAR(36) NOT NULL REFERENCES multiplayer_rooms(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    display_name VARCHAR(80) NOT NULL,
    role VARCHAR(32) NOT NULL,
    ready BOOLEAN NOT NULL DEFAULT FALSE,
    connected BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_mp_room_user UNIQUE (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS multiplayer_match_events (
    id VARCHAR(36) PRIMARY KEY,
    room_id VARCHAR(36) NOT NULL REFERENCES multiplayer_rooms(id) ON DELETE CASCADE,
    seq_num BIGINT NOT NULL,
    command_id VARCHAR(64) NOT NULL,
    actor_user_id VARCHAR(36) NOT NULL,
    event_type VARCHAR(40) NOT NULL,
    payload_json VARCHAR(2000) NOT NULL,
    state_checksum VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_mp_room_command UNIQUE (room_id, command_id),
    CONSTRAINT uq_mp_room_seq UNIQUE (room_id, seq_num)
);

CREATE TABLE IF NOT EXISTS player_ratings (
    user_id VARCHAR(36) PRIMARY KEY REFERENCES user_accounts(id) ON DELETE CASCADE,
    username VARCHAR(60) NOT NULL,
    elo_rating INTEGER NOT NULL DEFAULT 1200,
    matches_played INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    draws INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS verified_match_results (
    id VARCHAR(36) PRIMARY KEY,
    room_id VARCHAR(36) NOT NULL UNIQUE REFERENCES multiplayer_rooms(id) ON DELETE CASCADE,
    mode VARCHAR(30) NOT NULL,
    scenario_id VARCHAR(64) NOT NULL,
    scoring_version VARCHAR(20) NOT NULL,
    rescued_population INTEGER NOT NULL,
    casualties INTEGER NOT NULL,
    final_score INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS tournaments (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    scenario_id VARCHAR(64) NOT NULL,
    format VARCHAR(32) NOT NULL DEFAULT 'SINGLE_ELIMINATION',
    status VARCHAR(24) NOT NULL,
    champion_user_id VARCHAR(36),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS tournament_registrations (
    id VARCHAR(36) PRIMARY KEY,
    tournament_id VARCHAR(36) NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    seed_order INTEGER NOT NULL,
    eliminated BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_tourney_user UNIQUE (tournament_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_mp_rooms_status ON multiplayer_rooms(status);
CREATE INDEX IF NOT EXISTS idx_mp_events_room_seq ON multiplayer_match_events(room_id, seq_num);
CREATE INDEX IF NOT EXISTS idx_player_ratings_elo ON player_ratings(elo_rating DESC);
