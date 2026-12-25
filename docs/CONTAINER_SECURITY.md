# Container Security Hardening

- **Non-Root Runtime Users**: `backend` runs as `uid 1001` (`crisisverse`); `frontend-gateway` runs as `uid 101` (`nginxinc/nginx-unprivileged`).
- **Read-Only Root Filesystems**: `frontend-gateway`, `backend-a`, and `backend-b` run with `read_only: true` and `tmpfs: [/tmp]`.
- **Capability Dropping**: `cap_drop: [ALL]` and `no-new-privileges:true` on application and Redis containers; `postgres-postgis` omits `read_only` / `cap_drop: ALL` where required for `chown`/`gosu` data volume initialization.
- **Least-Privilege Database Role**: `init-postgis.sh` uses `POSTGRES_SUPERUSER` only during init and creates `crisisverse_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE`) for runtime + Flyway.
- **No Secrets in Image Layers**: `.dockerignore` excludes `.env*`, `data/`, `*.mv.db`, and `target/`.
