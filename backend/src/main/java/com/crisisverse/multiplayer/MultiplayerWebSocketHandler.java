package com.crisisverse.multiplayer;

import com.crisisverse.multiplayer.MultiplayerService.MatchCommandRequest;
import com.crisisverse.multiplayer.MultiplayerService.RoomDetail;
import com.crisisverse.multiplayer.MultiplayerService.TicketInfo;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

@Component
public class MultiplayerWebSocketHandler extends TextWebSocketHandler {
    private static final int MAX_PAYLOAD_BYTES = 16_384;

    private final MultiplayerService multiplayerService;
    private final ObjectMapper objectMapper;
    private final Map<String, TicketInfo> sessionUsers = new ConcurrentHashMap<>();
    private final Map<String, Set<WebSocketSession>> roomSessions = new ConcurrentHashMap<>();

    public MultiplayerWebSocketHandler(
            MultiplayerService multiplayerService, ObjectMapper objectMapper) {
        this.multiplayerService = multiplayerService;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String ticket = extractQueryParam(session.getUri(), "ticket");
        TicketInfo info = multiplayerService.consumeTicket(ticket);
        if (info == null) {
            session.close(CloseStatus.POLICY_VIOLATION);
            return;
        }
        sessionUsers.put(session.getId(), info);
        session.sendMessage(new TextMessage(objectMapper.writeValueAsString(
                Map.of("type", "CONNECTED", "protocolVersion", "1.0", "username", info.username()))));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        TicketInfo info = sessionUsers.get(session.getId());
        if (info == null) {
            session.close(CloseStatus.POLICY_VIOLATION);
            return;
        }
        if (message.getPayloadLength() > MAX_PAYLOAD_BYTES) {
            session.close(CloseStatus.TOO_BIG_TO_PROCESS);
            return;
        }
        JsonNode root = objectMapper.readTree(message.getPayload());
        String type = root.path("type").asText("");
        String roomId = root.path("roomId").asText("");

        if ("SUBSCRIBE".equals(type) && !roomId.isBlank()) {
            roomSessions.computeIfAbsent(roomId, k -> ConcurrentHashMap.newKeySet()).add(session);
            RoomDetail detail = multiplayerService.getRoom(roomId);
            session.sendMessage(new TextMessage(objectMapper.writeValueAsString(
                    Map.of("type", "SNAPSHOT", "room", detail))));
        } else if ("COMMAND".equals(type) && !roomId.isBlank()) {
            MatchCommandRequest cmd = objectMapper.treeToValue(root.path("command"), MatchCommandRequest.class);
            RoomDetail updated = multiplayerService.submitCommand(roomId, info.userId(), cmd);
            broadcastRoom(roomId, Map.of("type", "STATE_UPDATE", "room", updated));
        } else if ("PING".equals(type)) {
            session.sendMessage(new TextMessage("{\"type\":\"PONG\",\"protocolVersion\":\"1.0\"}"));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessionUsers.remove(session.getId());
        roomSessions.values().forEach(set -> set.remove(session));
    }

    private void broadcastRoom(String roomId, Map<String, Object> payload) throws IOException {
        Set<WebSocketSession> subs = roomSessions.getOrDefault(roomId, Set.of());
        String json = objectMapper.writeValueAsString(payload);
        for (WebSocketSession s : subs) {
            if (s.isOpen()) {
                s.sendMessage(new TextMessage(json));
            }
        }
    }

    private static String extractQueryParam(URI uri, String key) {
        if (uri == null || uri.getQuery() == null) return null;
        for (String pair : uri.getQuery().split("&")) {
            String[] kv = pair.split("=", 2);
            if (kv.length == 2 && key.equals(kv[0])) {
                return kv[1];
            }
        }
        return null;
    }
}
