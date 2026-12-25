# Docker Compose Guide

> **Note:** Local Docker commands are documented for future use and were **not** executed on the development laptop due to insufficient local disk space (`9.44 GB` free on `C:`). All Docker builds, Compose runs, and E2E checks were verified on GitHub Actions Linux runners.

## Commands
```bash
cp infrastructure/env/compose.env.example .env
# Edit .env with strong non-placeholder passwords and >=32-byte JWT_SECRET
docker compose --env-file .env config
docker compose --env-file .env build
docker compose --env-file .env up -d --wait
docker compose --env-file .env ps
docker compose --env-file .env logs -f backend-a backend-b
docker compose --env-file .env stop
docker compose --env-file .env down   # Never pass -v in environments with persistent user data
```
