# CrisisVerse AI

**Play to Save Lives. Think to Change the World.**

An AI-powered 3D disaster response digital twin, strategy simulation game, and intelligent resource optimization platform built with **React**, **TypeScript**, **Three.js (React Three Fiber)**, and **Java 21 + Spring Boot 3.4.3**.

> **Educational Simulation Notice:** CrisisVerse AI models a fictional Bengaluru-inspired urban environment using simplified educational disaster mechanics. It is not a scientifically validated prediction system or an operational emergency response tool, and is not yet production-ready.

---

## Problem Statement & Proposed Solution

Disaster response requires coordinating limited ambulances, fire trucks, police, and rescue units under rapidly evolving road closures, infrastructure failures, and hospital capacity constraints. **CrisisVerse AI** bridges interactive 3D strategy gaming with real-world computer science and operations research: players command emergency fleets in a deterministic 3D digital twin while inspecting causal chains, counterfactual timelines, and exact mathematical optimization algorithms.

---

## Key Features

### 3D Digital Twin & 5 Campaign Missions
- **M-01 Operation Rising Waters:** Progressive urban flooding, road closures, and stranded civilian rescues.
- **M-02 Faultline Protocol:** Urban earthquake structural damage, aftershocks, and isolated neighborhoods.
- **M-03 Ember Cascade:** Dynamic multi-building urban fires requiring proximity fire suppression.
- **M-04 Blackout Protocol:** Cascading power substation outages degrading hospitals and traffic signals.
- **M-05 Chain Reaction:** Multi-hazard cascading emergency combining flood, fire, and grid failures.

### Signature Simulation Engines (`simulation-engine/`)
- **Butterfly Effect Engine:** Directed acyclic causal event graph (DAG) tracing how disaster triggers and player dispatches ripple into downstream consequences.
- **Crisis Replay Engine & Time Travel:** Event-sourced command log, Mulberry32 PRNG state capture, FNV-1a checksums, periodic/manual checkpoints, and deterministic scrubbing/restoration.
- **Alternate Reality Engine:** Non-destructive counterfactual branching from historical checkpoints to compare alternative decisions side-by-side.
- **Human vs AI Championship & Agent Tournament:** Compete against 4 autonomous **heuristic/algorithmic** agents (`Random`, `Greedy`, `Hungarian`, `Strategic`). *(Trained reinforcement learning agents are planned for Phase 7.)*

### Java 21 Optimization Engine (`backend/com.crisisverse.optimization`)
- **11 Authenticated REST Endpoints** backed by pure-Java algorithms:
  - `BinaryMinHeap<T>`, `DijkstraRouter`, `AStarRouter` (admissible Euclidean heuristic with zero-heuristic fallback), iterative `BFS` & `DFS`
  - `HungarianAssigner` ($O(n^3)$ Kuhn-Munkres) vs Greedy assignment baseline
  - `DinicMaxFlowSolver` with minimum-cut bottleneck extraction
  - `KnapsackSupplyAllocator` ($O(nW)$ 0/1 Knapsack DP) vs Greedy baseline
  - `EmergencyTaskScheduler` (priority queue + starvation-preventing wait-time aging)
  - `InfrastructureDependencyAnalyzer` (Kahn's topological sort + cycle detection + failure propagation)
  - `KdTree2D` (planar $k$-nearest & radius facility search + brute-force baseline)
  - Rule-based `OptimizationAdvisorService` (explicitly algorithmic, not a trained ML model)

---

## System Architecture

```mermaid
flowchart LR
    UI["React 19 + TypeScript + R3F 3D Twin"] -->|"Same-Origin /api/v1"| NGX["Nginx Reverse Proxy (:8080)"]
    UI -->|"Offline Fallback"| SIM["Deterministic TS Simulation Engine"]
    NGX -->|"Round-Robin"| BE["Spring Boot 3.4.3 Backends (backend-a / backend-b)"]
    BE -->|"Flyway V1-V6 / Spatial"| PG["PostgreSQL 16 + PostGIS 3.4.3 (H2 Local Mode)"]
    BE -->|"Cache / Rate Limit & Revocation"| RD["Dual Isolated Redis 7.4.12 (Cache + Security)"]
```

### Repository Structure
```text
├── frontend/             # React 19, TypeScript, Vite, Three.js / R3F, Zustand, Tailwind
├── simulation-engine/    # Deterministic TS simulation, disasters, temporal & routing core
├── backend/              # Java 21, Spring Boot 3.4.3, Spring Security, JPA, Flyway, Optimization
├── tests/                # Playwright E2E (verify_phase6f/6g), DR/recovery/load verification
├── docs/                 # Architecture, DR/audit/load reports, Phase 7 AI contract & interview guides
├── infrastructure/       # Nginx, PostGIS init, Redis configs, PostgreSQL backup/restore scripts
└── .github/workflows/    # 9-job GitHub Actions CI pipeline (ci.yml)
```

---

## Security & Authentication
- **JWT + Refresh Token Rotation:** Short-lived HS256 access tokens held strictly in React memory (`useAuthStore`), paired with `HttpOnly` refresh cookies (`cv_refresh_token`), `PESSIMISTIC_WRITE` rotation, and family revocation on reuse.
- **Browser & API Hardening:** CSRF protection (`X-XSRF-TOKEN`) on cookie endpoints, Web Locks (`navigator.locks`) cross-tab refresh coordination, `Content-Security-Policy`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, BCrypt(12), and `PLAYER` / `ADMIN` RBAC.
- **Persistence Integrity & Quotas:** GZIP-compressed saves/replays/timelines with SHA-256 integrity hashes, `ETag`/`If-Match` revision conflict detection (`409 Conflict`), decompression-bomb limits, and `50 MiB` per-player storage quotas.
- **Verified vs Unverified Boundary:** Client-submitted outcomes, saves, replays, and timelines are stored as `UNVERIFIED` until authoritative server replay verification is implemented.

---

## Screenshots

| Main Menu & Backend Health | 3D Digital Twin & Tactical HUD | Java Optimization Lab |
| :---: | :---: | :---: |
| ![Main Menu](docs/screenshots/main-menu.png) | ![Tactical HUD](docs/screenshots/tactical-hud.png) | ![Algorithm Lab](docs/screenshots/algorithm-lab.png) |

---

## Getting Started

### Prerequisites
- **Node.js** 20+ & **npm**
- **Java 21 LTS** (Eclipse Temurin recommended)

### Backend (`localhost:8080`)
```powershell
Set-Location backend
.\mvnw.cmd clean verify
.\mvnw.cmd spring-boot:run
```

### Frontend (`localhost:5173`)
```powershell
Set-Location frontend
npm ci
npm run typecheck
npm run lint
npm run test:run
npm run dev
```

---

## Verified Test, Coverage & Benchmark Results (Phase 6G)
- **Automated Tests:** **89/89 local tests passed** (`50/50` Frontend Vitest + `39/39` Backend JUnit 5 / MockMvc) plus Testcontainers PostgreSQL, PostGIS, Redis, and Multi-Instance suites in CI.
- **Frontend Lint:** **0 errors, 0 warnings** (`oxlint`)
- **Backend Coverage (JaCoCo):** Local H2 **72.4%** lines (`3467/4787`), **53.4%** branches (`956/1789`); Combined 5-suite CI JaCoCo **84.9%** lines (`4064/4787`), **61.7%** branches (`1103/1789`).
- **Docker Compose & DR (`ubuntu-latest` CI):** `138.6 RPS` @ 10 concurrency (`0` errors) and `337.3 RPS` @ 50 concurrency (`0` 5xx; Security Redis `429` rate limiting active) on 2 backends; `15.81 s` measured `pg_dump`/`pg_restore` DR recovery; `0` backend Alpine OS HIGH/CRITICAL CVEs (`457 MB`).

---

## Current Status & Roadmap
- **Completed:** Phases 1–4 (3D Twin, Multi-Disaster, Temporal/Replay/Alternate Realities, Heuristic Agents), Phases 5A–5G (Spring Boot Backend, Auth, Progression, Cloud Saves/Replays/Timelines, Java Optimization Engine, Full-Stack Integration, Security Hardening), and Phases 6A–6G (PostgreSQL 16 + PostGIS 3.4.3, Dual Isolated Redis 7.4.12, Distributed JWT Revocation, 6-Service Docker Compose + Nginx, `pg_dump`/`pg_restore` DR, Combined Coverage, Security & Load Audits).
- **Planned (Phase 7):** Python FastAPI + PyTorch AI/RL optimization services (versioned integration contract documented in [PHASE7_AI_INTEGRATION_CONTRACT.md](docs/PHASE7_AI_INTEGRATION_CONTRACT.md)).
