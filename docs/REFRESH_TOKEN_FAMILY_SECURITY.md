# Refresh Token Family Security

- Refresh tokens use 48-byte `SecureRandom` values transported in `HttpOnly`, `SameSite` cookies (`cv_refresh_token`) and stored as SHA-256 hashes.
- `AuthService.refresh()` acquires pessimistic write locks (`findByTokenHashForUpdate`, `findByFamilyIdForUpdate`).
- On **refresh token reuse**:
  1. All tokens in the `family_id` are revoked.
  2. The `AuthSession` is marked `COMPROMISED` (`REFRESH_TOKEN_REUSED`).
  3. Security Redis `revoked-sid` is populated after commit.
  4. `REFRESH_TOKEN_REUSED` is persisted in a `REQUIRES_NEW` transaction so the audit record survives the `401` exception.
