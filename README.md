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
    UI["React 19 + TypeScript + R3F 3D Twin (:5173)"] -->|"Bearer JWT + X-Correlation-Id"| API["Spring Boot 3.4.3 Modular Monolith (:8080)"]
    UI -->|"Offline Fallback"| SIM["Deterministic TS Simulation Engine"]
    API -->|"Flyway V1-V3 / JPA"| H2["H2 File DB (PostgreSQL + PostGIS Pending Phase 6)"]
    API -->|"Pure Java DSA"| OPT["Optimization Engine (11 Endpoints)"]
```

### Repository Structure
```text
├── frontend/             # React 19, TypeScript, Vite, Three.js / R3F, Zustand, Tailwind
├── simulation-engine/    # Deterministic TS simulation, disasters, temporal & routing core
├── backend/              # Java 21, Spring Boot 3.4.3, Spring Security, JPA, Flyway, Optimization
├── tests/                # Playwright E2E (verify_phase2..5g), load tests, shared JSON fixtures
├── docs/                 # Architecture, security audit, threat model, benchmarks & API docs
├── infrastructure/       # Phase 6 containerization directory (pending Docker setup)
└── .github/workflows/    # GitHub Actions CI pipeline (ci.yml)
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

## Verified Test & Benchmark Results (Phase 5G)
- **Automated Tests:** **70/70 passed** (`39/39` Frontend Vitest + `31/31` Backend JUnit 5 / MockMvc)
- **Frontend Lint:** **0 errors, 0 warnings** (`oxlint`)
- **Backend Coverage (JaCoCo, 160 classes):** **84.5%** line coverage (`2886/3415`), **61.6%** branch coverage (`778/1262`)
- **Local Load Benchmark (`tests/load/load_test.mjs`, H2 file DB on Windows host):** **513.9 RPS** at `25` virtual users (`34.34 ms` median, `135.30 ms` P95, `0` errors). *(Local H2 measurements are not production scalability guarantees.)*

---

## Current Status & Roadmap
- **Completed:** Phases 1–4 (3D Twin, Multi-Disaster, Temporal/Replay/Alternate Realities, Heuristic Agents) & Phases 5A–5G (Spring Boot Backend, Auth, Progression, Cloud Saves/Replays/Timelines, Java Optimization Engine, Full-Stack Integration, Security Hardening).
- **Pending (Phase 6):** PostgreSQL, PostGIS spatial schema, Redis caching/rate-limiting/JWT revocation, and Docker Compose orchestration (pending local disk space & Docker Desktop setup).
- **Planned (Phase 7):** Python FastAPI + PyTorch AI/RL optimization services.
