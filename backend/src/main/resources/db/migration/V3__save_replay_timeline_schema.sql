CREATE TABLE saved_games (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    mission_session_id VARCHAR(36) REFERENCES mission_sessions(id) ON DELETE SET NULL,
    save_name VARCHAR(100) NOT NULL,
    slot_type VARCHAR(20) NOT NULL,
    slot_key VARCHAR(60) NOT NULL,
    mission_id VARCHAR(60) NOT NULL,
    scenario_seed BIGINT NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    game_mode VARCHAR(20) NOT NULL,
    simulation_tick INTEGER NOT NULL CHECK (simulation_tick >= 0),
    engine_version VARCHAR(20) NOT NULL,
    schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
    current_revision INTEGER NOT NULL DEFAULT 1 CHECK (current_revision >= 1),
    payload_compressed BYTEA NOT NULL,
    compression_algo VARCHAR(16) NOT NULL DEFAULT 'GZIP',
    uncompressed_size_bytes BIGINT NOT NULL CHECK (uncompressed_size_bytes >= 0),
    compressed_size_bytes BIGINT NOT NULL CHECK (compressed_size_bytes >= 0),
    content_hash VARCHAR(64) NOT NULL,
    simulation_checksum VARCHAR(32),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_saved_games_user_slot UNIQUE (user_id, slot_key)
);

CREATE TABLE save_game_versions (
    id VARCHAR(36) PRIMARY KEY,
    save_game_id VARCHAR(36) NOT NULL REFERENCES saved_games(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    revision_number INTEGER NOT NULL CHECK (revision_number >= 1),
    save_name VARCHAR(100) NOT NULL,
    simulation_tick INTEGER NOT NULL CHECK (simulation_tick >= 0),
    engine_version VARCHAR(20) NOT NULL,
    schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
    payload_compressed BYTEA NOT NULL,
    compression_algo VARCHAR(16) NOT NULL DEFAULT 'GZIP',
    uncompressed_size_bytes BIGINT NOT NULL CHECK (uncompressed_size_bytes >= 0),
    compressed_size_bytes BIGINT NOT NULL CHECK (compressed_size_bytes >= 0),
    content_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_save_version_rev UNIQUE (save_game_id, revision_number)
);

CREATE TABLE replay_recordings (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    mission_session_id VARCHAR(36) REFERENCES mission_sessions(id) ON DELETE SET NULL,
    title VARCHAR(120) NOT NULL,
    mission_id VARCHAR(60) NOT NULL,
    scenario_seed BIGINT NOT NULL,
    engine_version VARCHAR(20) NOT NULL,
    schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
    total_ticks INTEGER NOT NULL CHECK (total_ticks >= 0),
    duration_seconds DOUBLE PRECISION NOT NULL CHECK (duration_seconds >= 0),
    command_count INTEGER NOT NULL CHECK (command_count >= 0),
    checkpoint_count INTEGER NOT NULL CHECK (checkpoint_count >= 0),
    reported_outcome_json VARCHAR(2000) NOT NULL,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'UNVERIFIED',
    payload_compressed BYTEA NOT NULL,
    compression_algo VARCHAR(16) NOT NULL DEFAULT 'GZIP',
    uncompressed_size_bytes BIGINT NOT NULL CHECK (uncompressed_size_bytes >= 0),
    compressed_size_bytes BIGINT NOT NULL CHECK (compressed_size_bytes >= 0),
    content_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE replay_checkpoints (
    id VARCHAR(36) PRIMARY KEY,
    replay_id VARCHAR(36) NOT NULL REFERENCES replay_recordings(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    client_checkpoint_id VARCHAR(64) NOT NULL,
    label VARCHAR(120) NOT NULL,
    simulation_tick INTEGER NOT NULL CHECK (simulation_tick >= 0),
    timestamp_sec DOUBLE PRECISION NOT NULL CHECK (timestamp_sec >= 0),
    prng_state BIGINT NOT NULL,
    simulation_checksum VARCHAR(32) NOT NULL,
    command_log_length INTEGER NOT NULL CHECK (command_log_length >= 0),
    checkpoint_type VARCHAR(16) NOT NULL,
    schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
    payload_compressed BYTEA NOT NULL,
    uncompressed_size_bytes BIGINT NOT NULL CHECK (uncompressed_size_bytes >= 0),
    compressed_size_bytes BIGINT NOT NULL CHECK (compressed_size_bytes >= 0),
    content_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_replay_client_cp UNIQUE (replay_id, client_checkpoint_id)
);

CREATE TABLE alternate_timelines (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    parent_replay_id VARCHAR(36) NOT NULL REFERENCES replay_recordings(id) ON DELETE RESTRICT,
    parent_checkpoint_id VARCHAR(36) NOT NULL REFERENCES replay_checkpoints(id) ON DELETE RESTRICT,
    parent_timeline_id VARCHAR(36) REFERENCES alternate_timelines(id) ON DELETE RESTRICT,
    timeline_name VARCHAR(120) NOT NULL,
    branch_tick INTEGER NOT NULL CHECK (branch_tick >= 0),
    scenario_seed BIGINT NOT NULL,
    engine_version VARCHAR(20) NOT NULL,
    schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
    verification_status VARCHAR(20) NOT NULL DEFAULT 'UNVERIFIED',
    reported_original_outcome_json VARCHAR(2000) NOT NULL,
    reported_alternate_outcome_json VARCHAR(2000) NOT NULL,
    comparison_metrics_json VARCHAR(2000) NOT NULL,
    payload_compressed BYTEA NOT NULL,
    compression_algo VARCHAR(16) NOT NULL DEFAULT 'GZIP',
    uncompressed_size_bytes BIGINT NOT NULL CHECK (uncompressed_size_bytes >= 0),
    compressed_size_bytes BIGINT NOT NULL CHECK (compressed_size_bytes >= 0),
    content_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_saved_games_user_updated ON saved_games(user_id, updated_at DESC);
CREATE INDEX idx_save_versions_save_rev ON save_game_versions(save_game_id, revision_number DESC);
CREATE INDEX idx_replays_user_created ON replay_recordings(user_id, created_at DESC);
CREATE INDEX idx_replay_checkpoints_replay_tick ON replay_checkpoints(replay_id, simulation_tick ASC);
CREATE INDEX idx_timelines_user_created ON alternate_timelines(user_id, created_at DESC);
CREATE INDEX idx_timelines_parent_replay ON alternate_timelines(parent_replay_id);
CREATE INDEX idx_timelines_parent_timeline ON alternate_timelines(parent_timeline_id);
