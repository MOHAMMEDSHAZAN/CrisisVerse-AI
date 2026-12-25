# Authentication Session Management (`AuthSession`)

## Flyway Migration (`V6__distributed_auth_sessions.sql`)
- Adds `security_version BIGINT NOT NULL DEFAULT 1` to `user_accounts`.
- Creates `auth_sessions` (`ACTIVE`, `REVOKED`, `EXPIRED`, `COMPROMISED`, optimistic `@Version`, sanitized `device_label` and `browser_info`).
- Creates `revoked_access_tokens` (`jti_hash`, `session_id`, `user_id`, `reason`, `revoked_at`, `expires_at`).
- Creates `auth_security_events` for bounded, privacy-conscious security auditing.
- Invalidates pre-Phase-6E legacy refresh tokens so all active sessions have durable `AuthSession` records.

## Session APIs (`/api/v1/auth/sessions`)
- `GET /api/v1/auth/sessions`: Paginated session list (`current` indicator, sanitized device/browser, status, timestamps).
- `DELETE /api/v1/auth/sessions/{sessionId}`: Ownership-checked individual session revocation.
- `POST /api/v1/auth/sessions/revoke-others`: Revokes all other active sessions.
- `POST /api/v1/auth/sessions/revoke-all`: Revokes all sessions and increments `security_version`.
- `GET /api/v1/auth/security-events`: Paginated account-owned security activity.
