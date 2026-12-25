# Phase 6F Interview Guide: Docker, Nginx & Multi-Container Systems

1. **Why use multi-stage Dockerfiles?**
   - Separates build toolchains (JDK + Maven, Node + npm) from minimal runtime images (JRE, Nginx), shrinking image size and eliminating compilers/package managers from production attack surfaces.
2. **Why `proxy_next_upstream error timeout;` without `non_idempotent`?**
   - Retrying a timed-out `POST` (e.g., `/api/v1/saves` or `/api/v1/auth/register`) against a second backend can cause duplicate writes or false refresh-reuse detection if the first backend actually processed it.
3. **Why put `frontend-gateway` only on `gateway_net` and databases on `data_net` (`internal: true`)?**
   - Defense in depth: even if the Nginx gateway is compromised, it has no network route to PostgreSQL or Redis.
