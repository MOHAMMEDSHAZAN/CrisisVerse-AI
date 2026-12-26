# CrisisVerse AI

**Play to Save Lives. Think to Change the World.**

[![Live Static Demo](https://img.shields.io/badge/Play_Live_Demo-GitHub_Pages-06b6d4?style=for-the-badge)](https://mohammedshazan.github.io/CrisisVerse-AI/)
[![GitHub Release](https://img.shields.io/badge/Download_Android_APK-v1.1.0-10b981?style=for-the-badge)](https://github.com/MOHAMMEDSHAZAN/CrisisVerse-AI/releases)

An AI-powered 3D disaster response digital twin, strategy simulation game, and distributed optimization platform built with **React**, **TypeScript**, **Three.js (React Three Fiber)**, **MapLibre GL**, **Java 21 + Spring Boot 3.4.3**, **PostgreSQL 16 + PostGIS 3.4**, **Redis 7.4.12**, **Python 3.12 + FastAPI + PyTorch**, **Docker Compose**, and **Android (Kotlin + WebViewAssetLoader)**.

> **Live Static Demo vs Full-Stack Mode:** [https://mohammedshazan.github.io/CrisisVerse-AI/](https://mohammedshazan.github.io/CrisisVerse-AI/) runs the offline-capable 3D WebGL client in **Static Offline Demo** mode (5 campaign missions, Bengaluru Digital Twin, Algorithm Lab, Butterfly Effect, Crisis Replay, Alternate Timelines). Cloud saves, JWT auth, PostGIS spatial queries, and WebSocket multiplayer run via the local **Docker Compose** or **Spring Boot** stack.

---

## Architecture Overview

```mermaid
flowchart TB
  WEB["Web Client (React 19 + Three.js + MapLibre GL)"] --> NGX["Nginx Reverse Proxy (:8080)"]
  AND["Android App (Kotlin + WebViewAssetLoader)"] --> NGX
  NGX --> BA["Spring Boot backend-a (:8080)"]
  NGX --> BB["Spring Boot backend-b (:8080)"]
  BA --> PG[("PostgreSQL 16 + PostGIS 3.4\nFlyway V1–V11")]
  BB --> PG
  BA --> RC[("Redis Cache\nallkeys-lru")]
  BB --> RC
  BA --> RS[("Redis Security\nAOF + JWT Revocation")]
  BB --> RS
  BA --> AI["Python FastAPI AI Engine (:8000)\nheuristic-urgency-dispatch-v1 + RL/GNN"]
  BB --> AI
```

---

## Core Capabilities

### 1. 3D Digital Twin, Campaign & Bengaluru Simulation (`frontend/`, `simulation-engine/`)
- **5 Campaign Missions:** *Operation Rising Waters* (flood), *Faultline Protocol* (earthquake), *Ember Cascade* (fire), *Blackout Protocol* (power grid), and *Chain Reaction* (multi-hazard cascade).
- **Bengaluru Digital Twin (`bengaluru-indiranagar-v1`):** Bounded Indiranagar–Ulsoor 3D city (`42` road nodes, `71` segments, `56` buildings, `5` emergency facilities, `3` parks/water zones) with Three.js `InstancedMesh` rendering and MapLibre GL minimap.
- **Temporal & Causal Engines:** **Butterfly Effect Engine** (causal DAG), **Crisis Replay Engine** (event-sourced deterministic playback + checkpoints), **Alternate Reality Engine** (counterfactual timeline branching), and **Human vs AI Championship**.
- **Zero-Backend Static Demo:** Playable offline in Guest Mode or via GitHub Pages (`.github/workflows/pages-demo.yml`).

### 2. Enterprise Java 21 Backend & DSA Optimization (`backend/`)
- **Stateless Multi-Instance Cluster:** Spring Boot 3.4.3, Flyway `V1–V11`, BCrypt + JWT (`jti` claim) + `HttpOnly` refresh token rotation with reuse detection, CSRF/CORS, and immediate distributed logout via `redis-security`.
- **11 Authenticated Optimization Endpoints:** Pure-Java `BinaryMinHeap`, `DijkstraRouter`, `AStarRouter`, `HungarianAssigner`, `DinicMaxFlowSolver`, `KnapsackSupplyAllocator`, `EmergencyTaskScheduler`, `InfrastructureDependencyAnalyzer`, and `KdTree2D`.
- **PostGIS Spatial Intelligence & Multiplayer:** GiST-indexed geospatial queries (`2.24 ms` median across 1,000 synthetic facilities) and authoritative STOMP WebSocket multiplayer (`/ws/multiplayer`) with Elo rankings.

### 3. Python AI & Reinforcement Learning Engine (`ai-engine/`)
- **Active Production Policy:** `heuristic-urgency-dispatch-v1` (explainable urgency dispatch with circuit-breaker fallback).
- **RL & Experimental Research:** Gymnasium `CrisisVerse-DisasterResponse-v0` (`Discrete(79)` + dynamic action masking), `MaskablePPO` training/evaluation pipeline, plus Phase 9 experimental GNN, MARL, GRU forecaster, and XAI attribution modules.

### 4. Android Mobile Client (`android/`)
- Kotlin + `WebViewAssetLoader` (`com.crisisverse.ai`, `minSdk=26`, `targetSdk=35`) bundling the offline-capable 3D client with `allowFileAccess = false` hardening. Download `app-debug.apk` from [GitHub Releases](https://github.com/MOHAMMEDSHAZAN/CrisisVerse-AI/releases).

---

## Quick Start

### Option A: Local Full-Stack Docker Compose (Recommended)
```bash
cp .env.production.example .env.production
# Replace CHANGE_ME_* values in .env.production with `openssl rand -hex 32` / `16`
docker compose --env-file .env.production up -d --build --wait
```
Access the unified Nginx gateway at `http://localhost:8080`.

### Option B: Local Development Without Docker
```bash
# Terminal 1 — Backend (H2 file-backed DB + Flyway)
cd backend && ./mvnw spring-boot:run

# Terminal 2 — Frontend (Vite Dev Server)
cd frontend && npm ci && npm run dev

# Terminal 3 — AI Engine (FastAPI CPU)
cd ai-engine && pip install -r requirements.txt && uvicorn app.main:app --port 8000
```

---

## Documentation & Portfolio Reports

- [Final System Architecture](docs/FINAL_SYSTEM_ARCHITECTURE.md)
- [Hosting Feasibility Report](docs/HOSTING_FEASIBILITY_REPORT.md)
- [Production Deployment Guide](docs/PRODUCTION_DEPLOYMENT_GUIDE.md)
- [Final Android Release Guide](docs/FINAL_ANDROID_RELEASE_GUIDE.md)
- [Final Security Report](docs/FINAL_SECURITY_REPORT.md) & [Security Threat Model](docs/SECURITY_THREAT_MODEL.md)
- [Final Performance Report](docs/FINAL_PERFORMANCE_REPORT.md)
- [Final AI Evaluation Report](docs/FINAL_AI_EVALUATION_REPORT.md)
- [Final Test Report](docs/FINAL_TEST_REPORT.md) & [Known Limitations](docs/KNOWN_LIMITATIONS.md)
- [Resume Project Descriptions](docs/RESUME_PROJECT_DESCRIPTIONS.md) & [Technical Interview Guide](docs/TECHNICAL_INTERVIEW_GUIDE.md)
- [User Guide](docs/USER_GUIDE.md) & [Demo Video Script](docs/DEMO_VIDEO_SCRIPT.md)
- [Changelog](CHANGELOG.md) & [Development Status](DEVELOPMENT_STATUS.md)
