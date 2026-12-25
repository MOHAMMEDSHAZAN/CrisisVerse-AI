# Distributed Authentication Architecture (Phase 6E)

## Overview
Phase 6E upgrades CrisisVerse AI from stateless-until-expiry JWTs to **immediate distributed JWT revocation**, **durable authentication sessions (`AuthSession`)**, **atomic `security_version` enforcement**, and **multi-instance HTTP verification**.

```mermaid
sequenceDiagram
  participant Client
  participant Filter as JwtAuthenticationFilter
  participant RevSvc as DistributedRevocationService
  participant SecRedis as Security Redis
  participant DB as PostgreSQL / H2

  Client->>Filter: GET /api/v1/auth/me (Bearer JWT: jti, sid, securityVersion)
  Filter->>RevSvc: validatePrincipal(principal)
  RevSvc->>SecRedis: MGET revoked-jti, revoked-sid, user-secver
  alt Security Redis unavailable & fail-closed
    RevSvc-->>Filter: 503 SECURITY_DEPENDENCY_UNAVAILABLE
  else Redis check passes
    RevSvc->>DB: Verify UserAccount ACTIVE & securityVersion, AuthSession ACTIVE, !revoked_jti
    DB-->>RevSvc: VALID / REJECTED
  end
```
