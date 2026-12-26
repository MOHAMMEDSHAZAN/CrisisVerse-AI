# CrisisVerse AI — STRIDE Threat Model (Phase 12A)

| Component | Threat (STRIDE) | Mitigation |
|---|---|---|
| **Web & REST APIs** | Spoofing / Tampering / CSRF | JWT with `jti` + Redis revocation, HttpOnly refresh token rotation, `XSRF-TOKEN` double-submit CSRF, CSP + `X-Frame-Options: SAMEORIGIN`, `nosniff`. |
| **Android (`com.crisisverse.ai`)** | Insecure Storage / WebView Escape | `EncryptedSharedPreferences` + Android Keystore (`AES256_GCM`), `allowFileAccess=false`, `mixedContentMode=NEVER_ALLOW`, navigation allowlist (`appassets.androidplatform.net`), `cleartextTrafficPermitted=false` in release. |
| **WebSocket (`/ws/multiplayer`)** | Token Leak / Replay / Flood | Single-use 30s connection ticket (no JWT in URLs), `16 KB` payload cap, `commandId` uniqueness, `expectedServerTick` optimistic lock, `SPECTATOR` read-only enforcement. |
| **Geospatial & AI** | DoS / Untrusted Pickle | Bounded query limits (`<= 500`), bbox validation, SHA-256 checkpoint verification, `heuristic-urgency-dispatch-v1` fallback. |
| **Supply Chain & Containers** | Vulnerable Deps / Secrets | `npm audit --omit=dev --audit-level=high`, Trivy container scans + CycloneDX SBOM in CI, `.env` excluded from Git. |
