# CrisisVerse AI — Hosting & Cloud Deployment Feasibility Report

**Version:** 1.0.0  
**Scope:** Zero-cost vs self-hosted vs managed cloud deployment options for the full-stack CrisisVerse AI platform.

## 1. Architectural Constraint Summary

CrisisVerse AI consists of two distinct runtime tiers:

1. **Client-Side 3D Simulation Tier (`frontend/` + `simulation-engine/`)**
   - Static Vite + React + Three.js + React Three Fiber bundle (`base: './'`).
   - Runs 100% locally in-browser (all 5 campaign missions, Bengaluru Indiranagar–Ulsoor digital twin, Butterfly Effect Engine, Crisis Replay, Alternate Timelines, Algorithm Lab, Human vs AI Championship, and guest offline persistence).
   - **Hosting requirement:** Any static CDN or GitHub Pages (zero backend needed).

2. **Full-Stack Enterprise Tier (`docker-compose.yml`)**
   - **6-service stack:** `frontend-gateway` (Nginx), `backend-a` & `backend-b` (Java 21 Spring Boot), `postgres-postgis` (PostgreSQL 16 + PostGIS 3.4), `redis-cache` & `redis-security` (dual isolated Redis 7.4.12), plus optional `ai-engine` (Python 3.12 FastAPI + PyTorch CPU).
   - **RAM footprint:** ~2.5–4.0 GB total when all containers run concurrently.

## 2. Hosting Feasibility Matrix

| Deployment Target | Free Tier Available? | Supports Static WebGL Demo? | Supports Full 6-Service + AI Stack? | Trade-offs & Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **GitHub Pages** (`.github/workflows/pages-demo.yml`) | Yes (Free for public repos) | **Yes** | No (static only) | **Recommended for zero-cost public 3D demo.** No backend auth/cloud saves/multiplayer. |
| **Local Docker Compose** (`docker compose up -d`) | Yes (Free) | **Yes** | **Yes** | **Recommended for full-stack demos & evaluation.** Requires >= 4 GB RAM & ~15 GB disk. |
| **Oracle Cloud Always Free / Self-Hosted Linux VPS** | Yes (ARM Ampere A1 free tier, subject to region capacity) | **Yes** | **Yes** | Best zero-cost cloud option for full Docker Compose + TLS via Caddy/Certbot. |
| **Render / Railway / Fly.io Free Tiers** | Limited / Trial | Yes | **Partial / No** | Free tiers lack 2.5+ GB RAM + PostGIS + 2x Redis + 2x JVM without paid upgrades or sleep cold-starts. |
| **AWS ECS / GCP Cloud Run + Cloud SQL + Memorystore** | Paid | Yes | **Yes** | Enterprise production path; incurs managed DB/Redis/egress costs. |

## 3. Honest Production Boundary

- No paid cloud subscription was created in this project.
- Public static WebGL gameplay is supported via GitHub Pages (`.github/workflows/pages-demo.yml`) using `VITE_DEMO_MODE=static-guest`.
- Full multi-instance authentication, PostGIS spatial queries, Redis rate limiting, WebSocket multiplayer, and FastAPI AI inference are verified via the reproducible Docker Compose stack in GitHub Actions CI.
