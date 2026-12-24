package com.crisisverse.migration;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Repeatable, transactional H2-to-PostgreSQL data migration utility.
 * Intentionally excludes ephemeral refresh_tokens so users re-authenticate after cutover.
 * Never logs plaintext passwords or tokens.
 */
public final class H2ToPostgresMigrator {

    public record MigrationReport(
            boolean dryRun,
            boolean verified,
            Map<String, Long> sourceRowCounts,
            Map<String, Long> targetRowCounts,
            long verifiedPayloadHashes,
            List<String> notes) {}

    private static final List<String> MIGRATED_TABLES = List.of(
            "user_accounts",
            "player_profiles",
            "campaign_missions",
            "achievements",
            "player_campaign_progress",
            "mission_sessions",
            "player_achievements",
            "progression_events",
            "saved_games",
            "save_game_versions",
            "replay_recordings",
            "replay_checkpoints",
            "alternate_timelines");

    public MigrationReport migrate(
            String h2Url,
            String h2User,
            String h2Pass,
            String pgUrl,
            String pgUser,
            String pgPass,
            boolean dryRun)
            throws SQLException {
        try (Connection src = DriverManager.getConnection(h2Url, h2User, h2Pass);
                Connection dst = DriverManager.getConnection(pgUrl, pgUser, pgPass)) {
            return migrate(src, dst, dryRun);
        }
    }

    public MigrationReport migrate(Connection src, Connection dst, boolean dryRun) throws SQLException {
        Map<String, Long> sourceCounts = countTables(src);
        if (dryRun) {
            Map<String, Long> targetCounts = countTables(dst);
            return new MigrationReport(
                    true,
                    true,
                    sourceCounts,
                    targetCounts,
                    0L,
                    List.of("Dry-run completed. refresh_tokens intentionally excluded."));
        }

        boolean prevAutoCommit = dst.getAutoCommit();
        dst.setAutoCommit(false);
        try {
            copyTable(src, dst, "user_accounts",
                    "SELECT id, username, email, display_name, password_hash, role, status, created_at, updated_at FROM user_accounts",
                    "INSERT INTO user_accounts (id, username, email, display_name, password_hash, role, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
                    9);
            copyTable(src, dst, "player_profiles",
                    "SELECT id, user_id, experience_points, player_level, preferred_difficulty, game_preferences_json, avatar_id, created_at, updated_at, version FROM player_profiles",
                    "INSERT INTO player_profiles (id, user_id, experience_points, player_level, preferred_difficulty, game_preferences_json, avatar_id, created_at, updated_at, version) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    10);
            copyTable(src, dst, "campaign_missions",
                    "SELECT id, mission_code, title, description, disaster_type, difficulty, objectives_json, duration_seconds, scenario_version, prerequisite_mission_id, supported_modes, available FROM campaign_missions",
                    "INSERT INTO campaign_missions (id, mission_code, title, description, disaster_type, difficulty, objectives_json, duration_seconds, scenario_version, prerequisite_mission_id, supported_modes, available) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO NOTHING",
                    12);
            copyTable(src, dst, "achievements",
                    "SELECT id, title, description, xp_reward, category FROM achievements",
                    "INSERT INTO achievements (id, title, description, xp_reward, category) VALUES (?,?,?,?,?) ON CONFLICT (id) DO NOTHING",
                    5);
            copyTable(src, dst, "player_campaign_progress",
                    "SELECT id, user_id, mission_id, completed, verified_completed, best_reported_score, best_verified_score, attempt_count, updated_at, version FROM player_campaign_progress",
                    "INSERT INTO player_campaign_progress (id, user_id, mission_id, completed, verified_completed, best_reported_score, best_verified_score, attempt_count, updated_at, version) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    10);
            copyTable(src, dst, "mission_sessions",
                    "SELECT id, user_id, mission_id, scenario_version, engine_version, seed, game_mode, difficulty, status, verification_status, started_at, completed_at, reported_civilians_rescued, reported_civilians_lost, reported_objectives_completed, reported_duration_sec, reported_resource_efficiency, reported_score, idempotency_key, created_at, updated_at, version FROM mission_sessions",
                    "INSERT INTO mission_sessions (id, user_id, mission_id, scenario_version, engine_version, seed, game_mode, difficulty, status, verification_status, started_at, completed_at, reported_civilians_rescued, reported_civilians_lost, reported_objectives_completed, reported_duration_sec, reported_resource_efficiency, reported_score, idempotency_key, created_at, updated_at, version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    22);
            copyTable(src, dst, "player_achievements",
                    "SELECT id, user_id, achievement_id, source, progress_percent, unlocked_at FROM player_achievements",
                    "INSERT INTO player_achievements (id, user_id, achievement_id, source, progress_percent, unlocked_at) VALUES (?,?,?,?,?,?)",
                    6);
            copyTable(src, dst, "progression_events",
                    "SELECT id, user_id, event_key, source_type, reference_id, xp_delta, created_at FROM progression_events",
                    "INSERT INTO progression_events (id, user_id, event_key, source_type, reference_id, xp_delta, created_at) VALUES (?,?,?,?,?,?,?)",
                    7);
            copyTable(src, dst, "saved_games",
                    "SELECT id, user_id, mission_session_id, save_name, slot_type, slot_key, mission_id, scenario_seed, difficulty, game_mode, simulation_tick, engine_version, schema_version, current_revision, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, simulation_checksum, created_at, updated_at, version FROM saved_games",
                    "INSERT INTO saved_games (id, user_id, mission_session_id, save_name, slot_type, slot_key, mission_id, scenario_seed, difficulty, game_mode, simulation_tick, engine_version, schema_version, current_revision, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, simulation_checksum, created_at, updated_at, version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    23);
            copyTable(src, dst, "save_game_versions",
                    "SELECT id, save_game_id, user_id, revision_number, save_name, simulation_tick, engine_version, schema_version, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at FROM save_game_versions",
                    "INSERT INTO save_game_versions (id, save_game_id, user_id, revision_number, save_name, simulation_tick, engine_version, schema_version, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    14);
            copyTable(src, dst, "replay_recordings",
                    "SELECT id, user_id, mission_session_id, title, mission_id, scenario_seed, engine_version, schema_version, total_ticks, duration_seconds, command_count, checkpoint_count, reported_outcome_json, verification_status, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at, updated_at, version FROM replay_recordings",
                    "INSERT INTO replay_recordings (id, user_id, mission_session_id, title, mission_id, scenario_seed, engine_version, schema_version, total_ticks, duration_seconds, command_count, checkpoint_count, reported_outcome_json, verification_status, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at, updated_at, version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    22);
            copyTable(src, dst, "replay_checkpoints",
                    "SELECT id, replay_id, user_id, client_checkpoint_id, label, simulation_tick, timestamp_sec, prng_state, simulation_checksum, command_log_length, checkpoint_type, schema_version, payload_compressed, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at FROM replay_checkpoints",
                    "INSERT INTO replay_checkpoints (id, replay_id, user_id, client_checkpoint_id, label, simulation_tick, timestamp_sec, prng_state, simulation_checksum, command_log_length, checkpoint_type, schema_version, payload_compressed, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    17);
            // Migrate root timelines (parent_timeline_id IS NULL) before nested child timelines
            copyTable(src, dst, "alternate_timelines_root",
                    "SELECT id, user_id, parent_replay_id, parent_checkpoint_id, parent_timeline_id, timeline_name, branch_tick, scenario_seed, engine_version, schema_version, verification_status, reported_original_outcome_json, reported_alternate_outcome_json, comparison_metrics_json, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at, updated_at, version FROM alternate_timelines WHERE parent_timeline_id IS NULL",
                    "INSERT INTO alternate_timelines (id, user_id, parent_replay_id, parent_checkpoint_id, parent_timeline_id, timeline_name, branch_tick, scenario_seed, engine_version, schema_version, verification_status, reported_original_outcome_json, reported_alternate_outcome_json, comparison_metrics_json, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at, updated_at, version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    22);
            copyTable(src, dst, "alternate_timelines_child",
                    "SELECT id, user_id, parent_replay_id, parent_checkpoint_id, parent_timeline_id, timeline_name, branch_tick, scenario_seed, engine_version, schema_version, verification_status, reported_original_outcome_json, reported_alternate_outcome_json, comparison_metrics_json, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at, updated_at, version FROM alternate_timelines WHERE parent_timeline_id IS NOT NULL ORDER BY created_at ASC",
                    "INSERT INTO alternate_timelines (id, user_id, parent_replay_id, parent_checkpoint_id, parent_timeline_id, timeline_name, branch_tick, scenario_seed, engine_version, schema_version, verification_status, reported_original_outcome_json, reported_alternate_outcome_json, comparison_metrics_json, payload_compressed, compression_algo, uncompressed_size_bytes, compressed_size_bytes, content_hash, created_at, updated_at, version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    22);

            Map<String, Long> targetCounts = countTables(dst);
            for (String t : MIGRATED_TABLES) {
                long s = sourceCounts.getOrDefault(t, 0L);
                long d = targetCounts.getOrDefault(t, 0L);
                if (d < s) {
                    throw new IllegalStateException("Row count mismatch for table " + t + ": source=" + s + ", target=" + d);
                }
            }

            long verifiedHashes = verifyPayloadHashes(src, dst);
            dst.commit();
            return new MigrationReport(
                    false,
                    true,
                    sourceCounts,
                    targetCounts,
                    verifiedHashes,
                    List.of("Migration committed and verified. refresh_tokens excluded by cutover policy."));
        } catch (Exception ex) {
            dst.rollback();
            if (ex instanceof SQLException sqlEx) throw sqlEx;
            throw new SQLException("Migration failed and rolled back: " + ex.getMessage(), ex);
        } finally {
            dst.setAutoCommit(prevAutoCommit);
        }
    }

    private Map<String, Long> countTables(Connection conn) throws SQLException {
        Map<String, Long> counts = new LinkedHashMap<>();
        try (Statement st = conn.createStatement()) {
            for (String t : MIGRATED_TABLES) {
                try (ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM " + t)) {
                    rs.next();
                    counts.put(t, rs.getLong(1));
                }
            }
        }
        return counts;
    }

    private void copyTable(
            Connection src, Connection dst, String label, String selectSql, String insertSql, int cols)
            throws SQLException {
        try (Statement st = src.createStatement();
                ResultSet rs = st.executeQuery(selectSql);
                PreparedStatement ps = dst.prepareStatement(insertSql)) {
            while (rs.next()) {
                for (int i = 1; i <= cols; i++) {
                    ps.setObject(i, rs.getObject(i));
                }
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private long verifyPayloadHashes(Connection src, Connection dst) throws SQLException {
        long verified = 0;
        for (String table : List.of(
                "saved_games", "save_game_versions", "replay_recordings", "replay_checkpoints", "alternate_timelines")) {
            Map<String, String> srcHashes = new LinkedHashMap<>();
            try (Statement st = src.createStatement();
                    ResultSet rs = st.executeQuery("SELECT id, content_hash FROM " + table)) {
                while (rs.next()) {
                    srcHashes.put(rs.getString(1), rs.getString(2));
                }
            }
            try (PreparedStatement ps = dst.prepareStatement("SELECT content_hash FROM " + table + " WHERE id = ?")) {
                for (Map.Entry<String, String> e : srcHashes.entrySet()) {
                    ps.setString(1, e.getKey());
                    try (ResultSet rs = ps.executeQuery()) {
                        if (!rs.next() || !e.getValue().equals(rs.getString(1))) {
                            throw new IllegalStateException("Checksum mismatch in " + table + " for id=" + e.getKey());
                        }
                        verified++;
                    }
                }
            }
        }
        return verified;
    }
}
