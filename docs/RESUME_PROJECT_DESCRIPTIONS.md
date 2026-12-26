# CrisisVerse AI — Resume Project Descriptions

## Option 1: Full-Stack / Backend Software Engineer Focus
**CrisisVerse AI — Distributed 3D Disaster Simulation & Optimization Platform** (`Java 21, Spring Boot, PostgreSQL/PostGIS, Redis, React, Three.js, Docker`)
- Architected a stateless multi-instance Spring Boot 3.4 backend behind Nginx with Flyway migrations (V1–V11), PostGIS GiST spatial indexing (2.24 ms median query latency on 1,000 facilities), and dual isolated Redis 7.4 instances for cache-aside reads and atomic Lua token-bucket rate limiting.
- Engineered distributed authentication with BCrypt, JWT `jti` immediate revocation, `HttpOnly` refresh token rotation with reuse detection, and CSRF/CORS hardening verified across 2-instance integration tests and automated PostgreSQL backup/restore DR drills.
- Implemented a Java DSA optimization engine (hazard-aware A*/Dijkstra routing, priority-queue dispatch, resource allocation) and STOMP WebSocket authoritative multiplayer synchronization.

## Option 2: AI / Simulation / Game Engineering Focus
**CrisisVerse AI — AI-Powered Digital Twin & Disaster Strategy Game** (`TypeScript, Three.js, React Three Fiber, Python, FastAPI, PyTorch, Gymnasium`)
- Built a deterministic fixed-timestep 3D disaster simulation engine with 5 cascading-hazard campaign missions, a Bengaluru Indiranagar–Ulsoor digital twin (`MapLibre GL` + Three.js), Butterfly Effect causal graph, event-sourced Crisis Replay, and branching Alternate Timelines.
- Designed a Gymnasium `Discrete(79)` RL environment with dynamic action masking (`MaskablePPO` / `SB3`) alongside a Python FastAPI inference bridge with circuit-breaker fallback to an explainable urgency-weighted heuristic policy (`heuristic-urgency-dispatch-v1`).
- Automated a 10-job GitHub Actions CI/CD pipeline (Vitest, Pytest, Testcontainers, 6-service Docker Compose, Playwright E2E, Trivy SBOMs, and Android Gradle APK/AAB builds).
