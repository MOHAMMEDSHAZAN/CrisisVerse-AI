# Nginx Reverse Proxy (`infrastructure/nginx/nginx.conf`)

- **Same-Origin SPA & API**: Serves React static assets with `7d` immutable caching and proxies `/api/v1/` to `upstream crisisverse_backend` (`backend-a`, `backend-b`).
- **Safety Controls**:
  - Blocks `/actuator/` externally with HTTP `403`.
  - Sets `proxy_next_upstream error timeout;` (never retries non-idempotent `POST` requests automatically on ambiguous failures).
  - Propagates `X-Correlation-Id`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, and `client_max_body_size 4m`.
