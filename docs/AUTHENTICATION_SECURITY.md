# CrisisVerse AI — Authentication & Security Architecture (Phase 5B)

## 1. Architecture Overview
Authentication is implemented as a modular Spring Boot domain under `com.crisisverse.auth` and `com.crisisverse.security`:
- **Password Hashing:** `BCryptPasswordEncoder(12)` with explicit 72-byte UTF-8 input validation. Plaintext passwords are never stored or logged.
- **Access Tokens (Stateless JWT):** Short-lived HS256-signed JWTs (`15m` default) validated for signature, expiration, issuer (`crisisverse-backend`), audience (`crisisverse-client`), subject, `jti`, and role claims. Production startup fails safely if `JWT_SECRET` is missing or `< 32` bytes.
- **Refresh Tokens (Opaque + Rotated):** 48-byte `SecureRandom` opaque tokens (`7d` default), stored in H2/SQL as SHA-256 hex hashes (`token_hash`) with `family_id`, `expires_at`, `revoked_at`, and `replaced_by_hash`.
  - Delivered via `HttpOnly` cookie (`cv_refresh_token`) scoped to `/api/v1/auth` with environment-configured `Secure` and `SameSite` attributes.
  - **Concurrency & Reuse Detection:** `findByTokenHashForUpdate` uses `PESSIMISTIC_WRITE` locking inside `@Transactional(noRollbackFor = ApiException.class)`. Replaying a revoked token immediately revokes the entire `family_id`.
- **CSRF & CORS:**
  - `CookieCsrfTokenRepository.withHttpOnlyFalse()` protects cookie-authenticated endpoints (`/api/v1/auth/refresh`, `/api/v1/auth/logout`) using `X-XSRF-TOKEN`.
  - CORS restricts origins to `CORS_ALLOWED_ORIGINS` (no wildcard `*` with credentials).
- **Rate Limiting:** `AuthRateLimitingFilter` enforces a local in-memory per-IP window (`40 req/min` on `/api/v1/auth/**`). *Limitation:* single-instance only; Redis-backed distributed rate limiting is planned for Phase 6.
- **Stateless Access Token Note:** Already-issued JWT access tokens remain valid until their short expiration (`15m` default) after logout unless an explicit token denylist is added in a future phase.
