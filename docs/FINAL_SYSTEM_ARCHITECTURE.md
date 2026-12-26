# CrisisVerse AI — Final System Architecture

**Version:** 1.0.0  
**Tagline:** *Play to Save Lives. Think to Change the World.*

## 1. High-Level Architecture

```mermaid
flowchart TB
  subgraph Clients
    WEB["Web Client (React 19 + Three.js / R3F + MapLibre GL)"]
    AND["Android App (Kotlin + WebViewAssetLoader, minSdk 26 / targetSdk 35)"]
  end

  subgraph Edge
    NGX["Nginx Reverse Proxy (:8080) — Rate Limit + TLS/Security Headers + WS Upgrade"]
  end

  subgraph BackendCluster["Stateless Java 21 Spring Boot Cluster"]
    BA["backend-a (:8080) — REST + STOMP WebSocket + Java DSA/Opt + AI Bridge"]
    BB["backend-b (:8080) — REST + STOMP WebSocket + Java DSA/Opt + AI Bridge"]
  end

  subgraph DataLayer["Persistence & Distributed State"]
    PG[("PostgreSQL 16 + PostGIS 3.4\nFlyway V1–V11 + GiST Spatial Indexes")]
    RC[("Redis Cache (:6379)\nAllKeys-LRU Cache-Aside")]
    RS[("Redis Security (:6379)\nAOF + JWT JTI Revocation + Lua Rate Limiter")]
  end

  subgraph AIEngine["Python 3.12 FastAPI AI Engine (:8000)"]
    POL["Active Policy: heuristic-urgency-dispatch-v1"]
    RL["Experimental RL: MaskablePPO / PPO / DQN (Gymnasium)"]
    ADV["Phase 9 Experimental: GNN + MAPPO + GRU Forecaster + XAI"]
  end

  WEB --> NGX
  AND --> NGX
  NGX --> BA
  NGX --> BB
  BA --> PG
  BB --> PG
  BA --> RC
  BB --> RC
  BA --> RS
  BB --> RS
  BA --> AIEngine
  BB --> AIEngine
```

## 2. Core Subsystems

| Layer | Technology | Key Responsibilities |
| :--- | :--- | :--- |
| **3D Simulation & Frontend** | React, TypeScript, Vite, Three.js, React Three Fiber, Drei, MapLibre GL, Zustand | Deterministic fixed-timestep simulation (`simulation-engine/`), 5 campaign missions, Bengaluru Indiranagar–Ulsoor digital twin (`bengaluru-indiranagar-v1`), Butterfly Effect Engine, Crisis Replay, Alternate Timelines, Human vs AI Championship, Multiplayer lobby. |
| **Enterprise Backend** | Java 21, Spring Boot 3.4.3, Spring Security, JPA, Flyway, WebSocket STOMP | JWT + HttpOnly refresh token rotation, Redis `jti` immediate revocation, multi-instance session management, Java DSA optimization engine (11 endpoints), PostGIS spatial queries, authoritative multiplayer match engine. |
| **AI & RL Engine** | Python 3.12, FastAPI, NumPy, CPU-only PyTorch, Gymnasium, SB3 | Explainable urgency dispatch policy (`heuristic-urgency-dispatch-v1`), Gymnasium `CrisisVerse-DisasterResponse-v0` environment, RL training pipeline, GNN/MAPPO/GRU experimental endpoints, circuit-breaker fallback. |
| **Android Mobile Client** | Kotlin, Jetpack/WebViewAssetLoader, OkHttp | Offline-first bundled WebGL assets, native Android lifecycle & back-button handling, debug APK (`com.crisisverse.ai.debug`) & release AAB (`com.crisisverse.ai`). |
| **Infrastructure & CI** | Docker Compose, Nginx, PostgreSQL/PostGIS, Dual Redis, Prometheus, Grafana, Trivy | Multi-container orchestration, automated backup/restore DR drills, CycloneDX SBOMs, Trivy scanning, 10-job GitHub Actions CI + Android CI. |
