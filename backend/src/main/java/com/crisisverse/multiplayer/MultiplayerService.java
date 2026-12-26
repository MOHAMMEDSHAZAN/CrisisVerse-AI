package com.crisisverse.multiplayer;

import com.crisisverse.common.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MultiplayerService {
    private static final Set<String> VALID_MODES = Set.of("COOPERATIVE", "COMPETITIVE", "HUMAN_PLUS_AI");
    private static final Set<String> VALID_ROLES =
            Set.of("COMMANDER", "MEDICAL", "FIRE", "SAR", "SPECTATOR", "AI_TEAMMATE");
    private static final SecureRandom RNG = new SecureRandom();

    public record TicketInfo(String userId, String username, Instant expiresAt) {}

    public record RoomSummary(
            String id,
            String roomCode,
            String ownerUserId,
            String mode,
            String scenarioId,
            String datasetId,
            String graphVersion,
            int maxPlayers,
            boolean isPrivate,
            String status,
            int serverTick,
            int resourcesRemaining,
            int rescuedPopulation,
            int casualties,
            String stateChecksum,
            int participantCount) {}

    public record ParticipantView(
            String userId, String displayName, String role, boolean ready, boolean connected) {}

    public record RoomDetail(RoomSummary room, List<ParticipantView> participants, List<Map<String, Object>> recentEvents) {}

    public record CreateRoomRequest(
            String mode,
            String scenarioId,
            String datasetId,
            String graphVersion,
            Integer maxPlayers,
            Boolean isPrivate) {}

    public record JoinRoomRequest(String inviteCode, String role) {}

    public record MatchCommandRequest(
            String commandId,
            Integer expectedServerTick,
            String actionType,
            String vehicleId,
            String targetId,
            String protocolVersion) {}

    private final JdbcTemplate jdbc;
    private final Map<String, TicketInfo> tickets = new ConcurrentHashMap<>();

    public MultiplayerService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Object> issueConnectionTicket(String userId, String username) {
        byte[] raw = new byte[24];
        RNG.nextBytes(raw);
        String ticket = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        Instant exp = Instant.now().plusSeconds(30);
        tickets.put(ticket, new TicketInfo(userId, username, exp));
        return Map.of("ticket", ticket, "expiresAt", exp.toString(), "protocolVersion", "1.0");
    }

    public TicketInfo consumeTicket(String ticket) {
        if (ticket == null || ticket.isBlank()) return null;
        TicketInfo info = tickets.remove(ticket);
        if (info == null || info.expiresAt().isBefore(Instant.now())) {
            return null;
        }
        return info;
    }

    @Transactional
    public RoomDetail createRoom(String userId, String username, CreateRoomRequest req) {
        String mode = req.mode() == null ? "COOPERATIVE" : req.mode().toUpperCase();
        if (!VALID_MODES.contains(mode)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MODE", "Unsupported mode: " + mode);
        }
        int maxPlayers = req.maxPlayers() == null ? 4 : Math.max(2, Math.min(4, req.maxPlayers()));
        boolean isPrivate = Boolean.TRUE.equals(req.isPrivate());
        String roomId = UUID.randomUUID().toString();
        String roomCode = roomId.substring(0, 8).toUpperCase();
        String inviteCode = isPrivate ? "INV-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase() : null;
        String scenarioId = req.scenarioId() == null ? "bengaluru-ulsoor-monsoon" : req.scenarioId();
        String datasetId = req.datasetId() == null ? "bengaluru-indiranagar-v1" : req.datasetId();
        String graphVersion = req.graphVersion() == null ? "blr-graph-v1" : req.graphVersion();
        String checksum = sha256(roomId + ":0:100:0:0");
        Timestamp now = Timestamp.from(Instant.now());

        jdbc.update(
                """
                INSERT INTO multiplayer_rooms (
                    id, room_code, owner_user_id, mode, scenario_id, dataset_id, graph_version,
                    max_players, is_private, invite_code, status, server_tick, resources_remaining,
                    rescued_population, casualties, state_checksum, version, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'WAITING', 0, 100, 0, 0, ?, 0, ?, ?)
                """,
                roomId, roomCode, userId, mode, scenarioId, datasetId, graphVersion,
                maxPlayers, isPrivate, inviteCode, checksum, now, now);

        jdbc.update(
                """
                INSERT INTO multiplayer_participants (id, room_id, user_id, display_name, role, ready, connected, joined_at)
                VALUES (?, ?, ?, ?, 'COMMANDER', FALSE, TRUE, ?)
                """,
                UUID.randomUUID().toString(), roomId, userId, username, now);

        return getRoom(roomId);
    }

    public List<RoomSummary> listPublicRooms() {
        return jdbc.query(
                """
                SELECT r.*, (SELECT COUNT(*) FROM multiplayer_participants p WHERE p.room_id = r.id) AS p_count
                FROM multiplayer_rooms r
                WHERE r.is_private = FALSE AND r.status IN ('WAITING', 'READY', 'IN_PROGRESS')
                ORDER BY r.created_at DESC
                LIMIT 30
                """,
                (rs, idx) -> new RoomSummary(
                        rs.getString("id"),
                        rs.getString("room_code"),
                        rs.getString("owner_user_id"),
                        rs.getString("mode"),
                        rs.getString("scenario_id"),
                        rs.getString("dataset_id"),
                        rs.getString("graph_version"),
                        rs.getInt("max_players"),
                        rs.getBoolean("is_private"),
                        rs.getString("status"),
                        rs.getInt("server_tick"),
                        rs.getInt("resources_remaining"),
                        rs.getInt("rescued_population"),
                        rs.getInt("casualties"),
                        rs.getString("state_checksum"),
                        rs.getInt("p_count")));
    }

    public RoomDetail getRoom(String roomId) {
        List<RoomSummary> list = jdbc.query(
                """
                SELECT r.*, (SELECT COUNT(*) FROM multiplayer_participants p WHERE p.room_id = r.id) AS p_count
                FROM multiplayer_rooms r WHERE r.id = ?
                """,
                (rs, idx) -> new RoomSummary(
                        rs.getString("id"),
                        rs.getString("room_code"),
                        rs.getString("owner_user_id"),
                        rs.getString("mode"),
                        rs.getString("scenario_id"),
                        rs.getString("dataset_id"),
                        rs.getString("graph_version"),
                        rs.getInt("max_players"),
                        rs.getBoolean("is_private"),
                        rs.getString("status"),
                        rs.getInt("server_tick"),
                        rs.getInt("resources_remaining"),
                        rs.getInt("rescued_population"),
                        rs.getInt("casualties"),
                        rs.getString("state_checksum"),
                        rs.getInt("p_count")),
                roomId);
        if (list.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "ROOM_NOT_FOUND", "Room not found: " + roomId);
        }
        List<ParticipantView> participants = jdbc.query(
                "SELECT user_id, display_name, role, ready, connected FROM multiplayer_participants WHERE room_id = ? ORDER BY joined_at ASC",
                (rs, idx) -> new ParticipantView(
                        rs.getString("user_id"),
                        rs.getString("display_name"),
                        rs.getString("role"),
                        rs.getBoolean("ready"),
                        rs.getBoolean("connected")),
                roomId);
        List<Map<String, Object>> events = jdbc.queryForList(
                "SELECT seq_num, command_id, actor_user_id, event_type, payload_json, state_checksum FROM multiplayer_match_events WHERE room_id = ? ORDER BY seq_num DESC LIMIT 20",
                roomId);
        return new RoomDetail(list.get(0), participants, events);
    }

    @Transactional
    public RoomDetail joinRoom(String roomId, String userId, String username, JoinRoomRequest req) {
        RoomDetail detail = getRoom(roomId);
        RoomSummary room = detail.room();
        if (!"WAITING".equals(room.status()) && !"READY".equals(room.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "ROOM_NOT_JOINABLE", "Room is not open for joining.");
        }
        boolean alreadyMember = detail.participants().stream().anyMatch(p -> p.userId().equals(userId));
        if (alreadyMember) {
            return detail;
        }
        if (room.participantCount() >= room.maxPlayers()) {
            throw new ApiException(HttpStatus.CONFLICT, "ROOM_FULL", "Room capacity reached.");
        }
        if (room.isPrivate()) {
            String expectedInvite = jdbc.queryForObject(
                    "SELECT invite_code FROM multiplayer_rooms WHERE id = ?", String.class, roomId);
            if (req == null || expectedInvite == null || !expectedInvite.equals(req.inviteCode())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "INVALID_INVITE", "Invalid private room invite code.");
            }
        }
        String role = req != null && req.role() != null ? req.role().toUpperCase() : "MEDICAL";
        if (!VALID_ROLES.contains(role)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLE", "Unsupported role: " + role);
        }
        jdbc.update(
                """
                INSERT INTO multiplayer_participants (id, room_id, user_id, display_name, role, ready, connected, joined_at)
                VALUES (?, ?, ?, ?, ?, FALSE, TRUE, ?)
                """,
                UUID.randomUUID().toString(), roomId, userId, username, role, Timestamp.from(Instant.now()));
        return getRoom(roomId);
    }

    @Transactional
    public RoomDetail setReady(String roomId, String userId, boolean ready, String role) {
        getRoom(roomId);
        if (role != null) {
            String norm = role.toUpperCase();
            if (!VALID_ROLES.contains(norm)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLE", "Unsupported role: " + role);
            }
            jdbc.update(
                    "UPDATE multiplayer_participants SET ready = ?, role = ? WHERE room_id = ? AND user_id = ?",
                    ready, norm, roomId, userId);
        } else {
            jdbc.update(
                    "UPDATE multiplayer_participants SET ready = ? WHERE room_id = ? AND user_id = ?",
                    ready, roomId, userId);
        }
        return getRoom(roomId);
    }

    @Transactional
    public RoomDetail startMatch(String roomId, String userId) {
        RoomDetail detail = getRoom(roomId);
        if (!detail.room().ownerUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_ROOM_OWNER", "Only the room owner can start the match.");
        }
        if (detail.participants().size() < 2 && !"HUMAN_PLUS_AI".equals(detail.room().mode())) {
            throw new ApiException(HttpStatus.CONFLICT, "NEED_MORE_PLAYERS", "At least 2 players required.");
        }
        jdbc.update(
                "UPDATE multiplayer_rooms SET status = 'IN_PROGRESS', updated_at = ? WHERE id = ?",
                Timestamp.from(Instant.now()), roomId);
        return getRoom(roomId);
    }

    @Transactional
    public RoomDetail submitCommand(String roomId, String userId, MatchCommandRequest cmd) {
        RoomDetail detail = getRoom(roomId);
        RoomSummary room = detail.room();
        if (!"IN_PROGRESS".equals(room.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "MATCH_NOT_ACTIVE", "Match is not IN_PROGRESS.");
        }
        ParticipantView participant = detail.participants().stream()
                .filter(p -> p.userId().equals(userId))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "NOT_PARTICIPANT", "Not a match participant."));
        if ("SPECTATOR".equals(participant.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SPECTATOR_READ_ONLY", "Spectators cannot submit commands.");
        }
        if (cmd.commandId() == null || cmd.commandId().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_COMMAND_ID", "commandId is required.");
        }
        if (cmd.expectedServerTick() != null && cmd.expectedServerTick() != room.serverTick()) {
            throw new ApiException(HttpStatus.CONFLICT, "STALE_STATE_VERSION", "Expected serverTick " + room.serverTick());
        }

        int nextTick = room.serverTick() + 1;
        int nextResources = room.resourcesRemaining();
        int nextRescued = room.rescuedPopulation();
        String actionType = cmd.actionType() == null ? "PING" : cmd.actionType().toUpperCase();

        if ("DISPATCH".equals(actionType) || "EVACUATE".equals(actionType)) {
            if (nextResources < 10) {
                throw new ApiException(HttpStatus.CONFLICT, "INSUFFICIENT_RESOURCES", "Not enough team resources.");
            }
            nextResources -= 10;
            nextRescued += 12;
        }
        String nextChecksum = sha256(roomId + ":" + nextTick + ":" + nextResources + ":" + nextRescued + ":" + room.casualties());
        long nextSeq = jdbc.queryForObject(
                "SELECT COALESCE(MAX(seq_num), 0) + 1 FROM multiplayer_match_events WHERE room_id = ?",
                Long.class, roomId);

        try {
            jdbc.update(
                    """
                    INSERT INTO multiplayer_match_events (id, room_id, seq_num, command_id, actor_user_id, event_type, payload_json, state_checksum, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    UUID.randomUUID().toString(),
                    roomId,
                    nextSeq,
                    cmd.commandId(),
                    userId,
                    actionType,
                    "{\"vehicleId\":\"" + safe(cmd.vehicleId()) + "\",\"targetId\":\"" + safe(cmd.targetId()) + "\"}",
                    nextChecksum,
                    Timestamp.from(Instant.now()));
        } catch (DataIntegrityViolationException dup) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_COMMAND", "Duplicate commandId rejected.");
        }

        int updated = jdbc.update(
                """
                UPDATE multiplayer_rooms
                SET server_tick = ?, resources_remaining = ?, rescued_population = ?, state_checksum = ?, version = version + 1, updated_at = ?
                WHERE id = ? AND version = (SELECT version FROM multiplayer_rooms WHERE id = ?)
                """,
                nextTick, nextResources, nextRescued, nextChecksum, Timestamp.from(Instant.now()), roomId, roomId);
        if (updated == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "CONCURRENT_TICK_CONFLICT", "Concurrent match update; retry.");
        }
        return getRoom(roomId);
    }

    @Transactional
    public Map<String, Object> completeMatch(String roomId, String userId) {
        RoomDetail detail = getRoom(roomId);
        RoomSummary room = detail.room();
        if (!room.ownerUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_ROOM_OWNER", "Only the room owner can finalize the match.");
        }
        if ("COMPLETED".equals(room.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_COMPLETED", "Match already finalized.");
        }
        int finalScore = Math.max(0, room.rescuedPopulation() * 100 - room.casualties() * 60 + room.resourcesRemaining() * 5);
        jdbc.update("UPDATE multiplayer_rooms SET status = 'COMPLETED', updated_at = ? WHERE id = ?", Timestamp.from(Instant.now()), roomId);
        jdbc.update(
                """
                INSERT INTO verified_match_results (id, room_id, mode, scenario_id, scoring_version, rescued_population, casualties, final_score, created_at)
                VALUES (?, ?, ?, ?, 'v10.0', ?, ?, ?, ?)
                """,
                UUID.randomUUID().toString(), roomId, room.mode(), room.scenarioId(),
                room.rescuedPopulation(), room.casualties(), finalScore, Timestamp.from(Instant.now()));

        for (ParticipantView p : detail.participants()) {
            if ("SPECTATOR".equals(p.role()) || "AI_TEAMMATE".equals(p.role())) continue;
            ensureRatingRow(p.userId(), p.displayName());
            int delta = finalScore >= 1000 ? 18 : 8;
            jdbc.update(
                    """
                    UPDATE player_ratings
                    SET elo_rating = elo_rating + ?, matches_played = matches_played + 1,
                        wins = wins + ?, updated_at = ?
                    WHERE user_id = ?
                    """,
                    delta, finalScore >= 1000 ? 1 : 0, Timestamp.from(Instant.now()), p.userId());
        }

        return Map.of(
                "roomId", roomId,
                "status", "COMPLETED",
                "finalScore", finalScore,
                "rescuedPopulation", room.rescuedPopulation(),
                "scoringVersion", "v10.0");
    }

    public List<Map<String, Object>> getLeaderboard(int limit) {
        int bounded = Math.max(1, Math.min(limit, 50));
        return jdbc.queryForList(
                "SELECT user_id, username, elo_rating, matches_played, wins, losses FROM player_ratings ORDER BY elo_rating DESC, wins DESC LIMIT ?",
                bounded);
    }

    @Transactional
    public Map<String, Object> createTournament(String name, String scenarioId) {
        String id = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO tournaments (id, name, scenario_id, format, status, created_at) VALUES (?, ?, ?, 'SINGLE_ELIMINATION', 'OPEN', ?)",
                id, name, scenarioId == null ? "bengaluru-ulsoor-monsoon" : scenarioId, Timestamp.from(Instant.now()));
        return Map.of("id", id, "name", name, "format", "SINGLE_ELIMINATION", "status", "OPEN");
    }

    @Transactional
    public Map<String, Object> registerTournament(String tournamentId, String userId) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM tournament_registrations WHERE tournament_id = ?", Integer.class, tournamentId);
        jdbc.update(
                "INSERT INTO tournament_registrations (id, tournament_id, user_id, seed_order, eliminated) VALUES (?, ?, ?, ?, FALSE)",
                UUID.randomUUID().toString(), tournamentId, userId, (count == null ? 0 : count) + 1);
        return Map.of("tournamentId", tournamentId, "userId", userId, "registered", true);
    }

    public List<Map<String, Object>> listTournaments() {
        return jdbc.queryForList("SELECT id, name, scenario_id, format, status, champion_user_id, created_at FROM tournaments ORDER BY created_at DESC LIMIT 20");
    }

    private void ensureRatingRow(String userId, String username) {
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM player_ratings WHERE user_id = ?", Integer.class, userId);
        if (exists == null || exists == 0) {
            jdbc.update(
                    "INSERT INTO player_ratings (user_id, username, elo_rating, matches_played, wins, losses, draws, updated_at) VALUES (?, ?, 1200, 0, 0, 0, 0, ?)",
                    userId, username, Timestamp.from(Instant.now()));
        }
    }

    private static String safe(String s) {
        return s == null ? "" : s.replaceAll("[^A-Za-z0-9_\\-]", "");
    }

    private static String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return "checksum-unavailable";
        }
    }
}
