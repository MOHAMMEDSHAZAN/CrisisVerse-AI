# Phase 10 Real-Time Multiplayer Architecture (10A–10E)

## 1. WebSocket & Ticket Authentication (10A)
- **Endpoint:** `/ws/multiplayer` (`WebSocketConfig.java`, `MultiplayerWebSocketHandler.java`).
- **Security:** Short-lived, single-use connection tickets (`POST /api/v1/multiplayer/connection-ticket`, 30s TTL) prevent JWT exposure in WebSocket URLs. Message size capped at `16 KB`; allowed origins explicitly restricted.

## 2. Authoritative Simulation & Anti-Cheat (10B, 10E)
- **Durable State (`V10__multiplayer_rankings_tournaments.sql`):** `multiplayer_rooms`, `multiplayer_participants`, `multiplayer_match_events`.
- **Idempotency & Optimistic Locking:** Unique `(room_id, command_id)` and `(room_id, seq_num)` constraints + `expectedServerTick` check reject duplicate commands (`409 DUPLICATE_COMMAND`) and stale updates (`409 STALE_STATE_VERSION`).
- **Spectator Isolation:** `SPECTATOR` role is strictly read-only (`403 SPECTATOR_READ_ONLY`).

## 3. Cooperative, Competitive & Rankings (10C–10D)
- **Modes:** `COOPERATIVE` (2–4 players with `COMMANDER`, `MEDICAL`, `FIRE`, `SAR`), `COMPETITIVE`, and `HUMAN_PLUS_AI`.
- **Verified Scoring & Elo:** `completeMatch` computes authoritative score server-side, records `verified_match_results` once per room, and updates `player_ratings` (`GET /api/v1/multiplayer/leaderboards`).
- **Tournaments:** Single-elimination tournament creation and registration (`tournaments`, `tournament_registrations`).
