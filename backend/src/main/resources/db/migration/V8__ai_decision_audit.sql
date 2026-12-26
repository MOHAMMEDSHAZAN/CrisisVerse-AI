CREATE TABLE IF NOT EXISTS ai_decision_audits (
    id UUID PRIMARY KEY,
    player_id UUID NOT NULL,
    simulation_seed BIGINT NOT NULL,
    selected_action VARCHAR(64) NOT NULL,
    recommendation_source VARCHAR(64) NOT NULL,
    model_version VARCHAR(32) NOT NULL,
    explanation_method VARCHAR(64) NOT NULL,
    fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_decision_player ON ai_decision_audits(player_id, created_at);
