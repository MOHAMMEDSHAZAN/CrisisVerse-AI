-- Phase 6E: Durable Authentication Sessions, Access Token Revocation, Account Security Version & Security Events
-- Compatible with H2 (MODE=PostgreSQL), PostgreSQL 16, and PostGIS-enabled PostgreSQL.

ALTER TABLE user_accounts ADD COLUMN security_version BIGINT NOT NULL DEFAULT 1;

-- Invalidate pre-Phase-6E legacy refresh tokens so all active sessions use durable AuthSession records.
UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE revoked_at IS NULL;

CREATE TABLE auth_sessions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    family_id VARCHAR(36) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL,
    device_label VARCHAR(80) NOT NULL,
    browser_info VARCHAR(120) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    last_activity_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP,
    revocation_reason VARCHAR(80),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT fk_auth_sessions_user FOREIGN KEY (user_id) REFERENCES user_accounts(id) ON DELETE CASCADE,
    CONSTRAINT chk_auth_sessions_version CHECK (version >= 0)
);

CREATE INDEX idx_auth_sessions_user_status ON auth_sessions(user_id, status);
CREATE INDEX idx_auth_sessions_expires ON auth_sessions(expires_at);

CREATE TABLE revoked_access_tokens (
    jti_hash VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(36),
    user_id VARCHAR(36) NOT NULL,
    reason VARCHAR(80) NOT NULL,
    revoked_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_revoked_tokens_expires ON revoked_access_tokens(expires_at);
CREATE INDEX idx_revoked_tokens_user ON revoked_access_tokens(user_id);

CREATE TABLE auth_security_events (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36),
    session_id VARCHAR(36),
    event_type VARCHAR(40) NOT NULL,
    outcome VARCHAR(20) NOT NULL,
    detail VARCHAR(255),
    correlation_id VARCHAR(64),
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_auth_sec_events_user_time ON auth_security_events(user_id, created_at);
CREATE INDEX idx_auth_sec_events_time ON auth_security_events(created_at);
