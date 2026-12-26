# CrisisVerse AI — LinkedIn, GitHub Description & STAR Interview Pack

## 1. GitHub Repository Description
> AI-powered 3D disaster response digital twin and strategy game built with React, Three.js, MapLibre GL, Java 21 Spring Boot, PostgreSQL/PostGIS, dual Redis, Python FastAPI/PyTorch, Docker Compose, and Android Kotlin.

## 2. LinkedIn Project Announcement
Excited to share **CrisisVerse AI (v1.1.0)** — an interactive 3D disaster response digital twin and distributed optimization platform!

Built to bridge strategy gaming with real-world systems engineering & operations research:
- **3D Web & Mobile Client:** React 19, TypeScript, Three.js / React Three Fiber, MapLibre GL, and an offline-capable Android APK (`Kotlin` + `WebViewAssetLoader`).
- **5 Campaign Missions + Bengaluru Digital Twin:** Indiranagar–Ulsoor 3D road network (`42` nodes, `71` segments), Butterfly Effect causal DAG, deterministic Crisis Replay, and branching Alternate Timelines.
- **Enterprise Java 21 Cluster:** Stateless Spring Boot 3.4 backends behind Nginx, Flyway `V1–V11`, PostGIS GiST spatial indexing (`2.24 ms` median latency), dual isolated Redis 7.4 (cache + JWT `jti` revocation + Lua rate limiting), and STOMP WebSocket multiplayer.
- **Python AI & RL Engine:** FastAPI + Gymnasium `Discrete(79)` RL environment (`MaskablePPO`) with a circuit-breaker fallback to an explainable urgency-weighted heuristic policy (`heuristic-urgency-dispatch-v1`).

Play the live static WebGL demo: https://mohammedshazan.github.io/CrisisVerse-AI/
Source & Android APK Releases: https://github.com/MOHAMMEDSHAZAN/CrisisVerse-AI

## 3. STAR-Format Explanation
- **Situation:** Disaster response teams must coordinate scarce ambulances, fire trucks, and repair crews under cascading infrastructure failures, while traditional dashboards lack interactive counterfactual testing.
- **Task:** Architect an educational 3D disaster strategy game paired with an enterprise-grade distributed backend, spatial database, RL experimentation pipeline, and Android client—all verifiable via automated CI without paid cloud hosting.
- **Action:** Implemented a deterministic fixed-timestep simulation (`simulation-engine/`) with event-sourced checkpoints, a Java 21 Spring Boot optimization cluster (11 DSA endpoints, PostGIS, dual Redis isolation, WebSocket multiplayer), a Python FastAPI/Gymnasium AI bridge with honest heuristic fallback, and a 10-job GitHub Actions CI + Android CI + GitHub Pages pipeline.
- **Result:** Delivered `v1.1.0` with 61+ frontend unit tests, 36+ AI engine tests, multi-instance PostgreSQL/PostGIS/Redis integration tests, automated DR backup/restore drills, Trivy SBOM scans, live GitHub Pages deployment, and verified Android APK builds.
