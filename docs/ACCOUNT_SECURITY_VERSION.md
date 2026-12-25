# Account Security Version (`security_version`)

- Stored durably on `user_accounts.security_version` (`DEFAULT 1`).
- Embedded in every JWT access token as the `securityVersion` claim.
- Atomically incremented via `UPDATE UserAccount u SET u.securityVersion = u.securityVersion + 1 ...` on:
  - Password change (`POST /api/v1/auth/change-password`)
  - Sign out of all sessions (`POST /api/v1/auth/sessions/revoke-all`)
- Any JWT whose `securityVersion` does not match the database (or is older than the Security Redis `user-secver` hint) is immediately rejected with `401 Unauthorized`.
