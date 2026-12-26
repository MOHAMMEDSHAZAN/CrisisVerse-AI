# CrisisVerse AI — Production Deployment Guide

**Version:** 1.0.0

## 1. Local Full-Stack Docker Compose Deployment

### Prerequisites
- Docker Engine 24+ and Docker Compose v2
- 4 GB+ free RAM (for 2x Spring Boot JVMs, PostgreSQL/PostGIS, 2x Redis, Nginx, and FastAPI AI Engine)
- OpenSSL (to generate ephemeral cryptographic secrets)

### Step-by-Step Setup

1. **Create production environment file from template:**
   ```bash
   cp .env.production.example .env.production
   ```

2. **Generate strong random secrets** (replace every `CHANGE_ME_*` value in `.env.production`):
   ```bash
   openssl rand -hex 32   # Use for JWT_SECRET
   openssl rand -hex 16   # Use for POSTGRES_SUPERUSER_PASSWORD, APP_DB_PASSWORD, REDIS_*_PASSWORD
   ```

3. **Validate and start the stack:**
   ```bash
   docker compose --env-file .env.production config -q
   docker compose --env-file .env.production up -d --build --wait
   ```

4. **Verify service health:**
   ```bash
   docker compose --env-file .env.production ps
   curl -fsS http://localhost:8080/api/v1/health
   ```

5. **Run database backup & verification:**
   ```bash
   ./infrastructure/scripts/backup-postgres.sh
   ./infrastructure/scripts/verify-backup.sh
   ```

## 2. Local Development Mode (No Docker Required)

- **Backend (H2 file-backed DB + Flyway):**
  ```bash
  cd backend
  ./mvnw spring-boot:run
  ```
- **Frontend (Vite Dev Server):**
  ```bash
  cd frontend
  npm ci
  npm run dev
  ```
- **AI Engine (FastAPI CPU):**
  ```bash
  cd ai-engine
  pip install -r requirements.txt
  uvicorn app.main:app --host 0.0.0.0 --port 8000
  ```

## 3. Public Static Demo (GitHub Pages)

The workflow [`.github/workflows/pages-demo.yml`](../.github/workflows/pages-demo.yml) builds `frontend/dist` with `base: './'` and `VITE_ENABLE_MOCK_SIMULATION=true`, allowing anyone to play the 3D disaster simulation, Bengaluru Digital Twin, and Algorithm Lab directly in the browser without backend hosting costs.
