# Immediate JWT Revocation (`DistributedRevocationService`)

## Why Redis Alone Is Not Authoritative
If Redis restarts, evicts keys, or misses a post-commit write, treating "absent Redis key = valid session" would resurrect revoked sessions. Therefore, CrisisVerse AI uses **Security Redis** for low-latency revocation hints (`crisisverse:v1:security:revoked-jti:{sha256(jti)}`, `revoked-sid:{sid}`, `user-secver:{userId}`) paired with **authoritative PostgreSQL/H2 validation** on every protected request.

- **Logout**: Revokes `RefreshToken` family, marks `AuthSession` `REVOKED`, persists `RevokedAccessToken` (`jti_hash`), and writes Redis revocation keys after transaction commit.
- **Definition of Immediate Revocation**: Any subsequent authorization check after the durable revocation transaction commits is rejected with `401 Unauthorized` across all backend instances.
