package com.crisisverse.multiplayer;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.multiplayer.MultiplayerService.CreateRoomRequest;
import com.crisisverse.multiplayer.MultiplayerService.JoinRoomRequest;
import com.crisisverse.multiplayer.MultiplayerService.MatchCommandRequest;
import com.crisisverse.multiplayer.MultiplayerService.RoomDetail;
import com.crisisverse.multiplayer.MultiplayerService.RoomSummary;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/multiplayer")
public class MultiplayerController {
    private final MultiplayerService service;

    public MultiplayerController(MultiplayerService service) {
        this.service = service;
    }

    @PostMapping("/connection-ticket")
    public Map<String, Object> issueTicket(@AuthenticationPrincipal AuthenticatedPrincipal principal) {
        return service.issueConnectionTicket(principal.userId().toString(), principal.username());
    }

    @PostMapping("/rooms")
    @ResponseStatus(HttpStatus.CREATED)
    public RoomDetail createRoom(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @RequestBody CreateRoomRequest req) {
        return service.createRoom(principal.userId().toString(), principal.username(), req);
    }

    @GetMapping("/rooms")
    public List<RoomSummary> listRooms() {
        return service.listPublicRooms();
    }

    @GetMapping("/rooms/{roomId}")
    public RoomDetail getRoom(@PathVariable String roomId) {
        return service.getRoom(roomId);
    }

    @PostMapping("/rooms/{roomId}/join")
    public RoomDetail joinRoom(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String roomId,
            @RequestBody(required = false) JoinRoomRequest req) {
        return service.joinRoom(roomId, principal.userId().toString(), principal.username(), req);
    }

    @PostMapping("/rooms/{roomId}/ready")
    public RoomDetail setReady(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String roomId,
            @RequestBody Map<String, Object> body) {
        boolean ready = Boolean.TRUE.equals(body.get("ready"));
        String role = body.get("role") == null ? null : String.valueOf(body.get("role"));
        return service.setReady(roomId, principal.userId().toString(), ready, role);
    }

    @PostMapping("/rooms/{roomId}/start")
    public RoomDetail startMatch(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String roomId) {
        return service.startMatch(roomId, principal.userId().toString());
    }

    @PostMapping("/rooms/{roomId}/commands")
    public RoomDetail submitCommand(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String roomId,
            @RequestBody MatchCommandRequest cmd) {
        return service.submitCommand(roomId, principal.userId().toString(), cmd);
    }

    @PostMapping("/rooms/{roomId}/complete")
    public Map<String, Object> completeMatch(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String roomId) {
        return service.completeMatch(roomId, principal.userId().toString());
    }

    @GetMapping("/leaderboards")
    public List<Map<String, Object>> leaderboard(@RequestParam(defaultValue = "20") int limit) {
        return service.getLeaderboard(limit);
    }

    @PostMapping("/tournaments")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createTournament(@RequestBody Map<String, String> body) {
        return service.createTournament(
                body.getOrDefault("name", "Bengaluru Emergency Cup"),
                body.getOrDefault("scenarioId", "bengaluru-ulsoor-monsoon"));
    }

    @PostMapping("/tournaments/{tournamentId}/register")
    public Map<String, Object> registerTournament(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String tournamentId) {
        return service.registerTournament(tournamentId, principal.userId().toString());
    }

    @GetMapping("/tournaments")
    public List<Map<String, Object>> listTournaments() {
        return service.listTournaments();
    }
}
