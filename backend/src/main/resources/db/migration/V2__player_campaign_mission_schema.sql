CREATE TABLE player_profiles (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE REFERENCES user_accounts(id) ON DELETE CASCADE,
    experience_points INTEGER NOT NULL DEFAULT 0 CHECK (experience_points >= 0),
    player_level INTEGER NOT NULL DEFAULT 1 CHECK (player_level >= 1),
    preferred_difficulty VARCHAR(20) NOT NULL DEFAULT 'INTERMEDIATE',
    game_preferences_json VARCHAR(1000) NOT NULL DEFAULT '{}',
    avatar_id VARCHAR(40) NOT NULL DEFAULT 'avatar-responder',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE campaign_missions (
    id VARCHAR(60) PRIMARY KEY,
    mission_code VARCHAR(16) NOT NULL UNIQUE,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(500) NOT NULL,
    disaster_type VARCHAR(30) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    objectives_json VARCHAR(2000) NOT NULL,
    duration_seconds INTEGER NOT NULL CHECK (duration_seconds > 0),
    scenario_version VARCHAR(20) NOT NULL,
    prerequisite_mission_id VARCHAR(60),
    supported_modes VARCHAR(120) NOT NULL,
    available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE player_campaign_progress (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    mission_id VARCHAR(60) NOT NULL REFERENCES campaign_missions(id) ON DELETE CASCADE,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    verified_completed BOOLEAN NOT NULL DEFAULT FALSE,
    best_reported_score INTEGER NOT NULL DEFAULT 0 CHECK (best_reported_score >= 0),
    best_verified_score INTEGER NOT NULL DEFAULT 0 CHECK (best_verified_score >= 0),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_player_mission_progress UNIQUE (user_id, mission_id)
);

CREATE TABLE mission_sessions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    mission_id VARCHAR(60) NOT NULL REFERENCES campaign_missions(id),
    scenario_version VARCHAR(20) NOT NULL,
    engine_version VARCHAR(20) NOT NULL,
    seed BIGINT NOT NULL,
    game_mode VARCHAR(20) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    verification_status VARCHAR(20) NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    reported_civilians_rescued INTEGER CHECK (reported_civilians_rescued >= 0),
    reported_civilians_lost INTEGER CHECK (reported_civilians_lost >= 0),
    reported_objectives_completed INTEGER CHECK (reported_objectives_completed >= 0),
    reported_duration_sec DOUBLE PRECISION CHECK (reported_duration_sec >= 0),
    reported_resource_efficiency INTEGER CHECK (reported_resource_efficiency >= 0),
    reported_score INTEGER CHECK (reported_score >= 0),
    idempotency_key VARCHAR(80) UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE achievements (
    id VARCHAR(60) PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(300) NOT NULL,
    xp_reward INTEGER NOT NULL CHECK (xp_reward >= 0),
    category VARCHAR(30) NOT NULL
);

CREATE TABLE player_achievements (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    achievement_id VARCHAR(60) NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
    source VARCHAR(30) NOT NULL,
    progress_percent INTEGER NOT NULL DEFAULT 100 CHECK (progress_percent >= 0 AND progress_percent <= 100),
    unlocked_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_user_achievement UNIQUE (user_id, achievement_id)
);

CREATE TABLE progression_events (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
    event_key VARCHAR(120) NOT NULL UNIQUE,
    source_type VARCHAR(30) NOT NULL,
    reference_id VARCHAR(60) NOT NULL,
    xp_delta INTEGER NOT NULL CHECK (xp_delta >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_mission_sessions_user_created ON mission_sessions(user_id, created_at DESC);
CREATE INDEX idx_player_progress_user ON player_campaign_progress(user_id);
CREATE INDEX idx_progression_events_user ON progression_events(user_id);
