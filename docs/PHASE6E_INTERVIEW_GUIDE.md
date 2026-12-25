# Phase 6E Interview Guide: Distributed Authentication & Revocation

1. **How do you achieve immediate JWT revocation without losing stateless scalability?**
   - Short-lived JWTs (`15m`) carry `jti`, `sid`, and `securityVersion`. Security Redis caches revocations (`revoked-jti`, `revoked-sid`, `user-secver`), while PostgreSQL `auth_sessions` and `user_accounts.security_version` remain authoritative against Redis restarts or key loss.
2. **Why `noeviction` + fail-closed `503` for Security Redis?**
   - Evicting security keys or silently falling back to allow-all during an outage undermines brute-force and revocation guarantees. Returning `503` preserves security correctness.
3. **Why use `REQUIRES_NEW` for `REFRESH_TOKEN_REUSED` security events?**
   - When reuse is detected, `AuthService.refresh()` throws `401 REFRESH_TOKEN_REUSED`. Recording the audit event in a separate transaction guarantees the security alert is persisted even if the outer request aborts.
