# Security Event Auditing (`auth_security_events`)

- Records `LOGIN_SUCCESS`, `LOGIN_FAILURE`, `SESSION_CREATED`, `SESSION_REVOKED`, `OTHER_SESSIONS_REVOKED`, `ALL_SESSIONS_REVOKED`, `REFRESH_TOKEN_REUSED`, `PASSWORD_CHANGED`, `PASSWORD_CHANGE_FAILED`, and `REVOKED_TOKEN_REJECTED` with `correlation_id` and `created_at`.
- Never logs passwords, raw JWTs, raw refresh tokens, or cookies.
- `SecurityEventService.cleanupExpiredAuthRecords(...)` performs bounded retention cleanup of expired tokens, sessions, and aged audit events without touching gameplay data.
