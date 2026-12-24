# CrisisVerse AI — System Architecture

## 1. Architectural Vision

**CrisisVerse AI** is an AI-powered digital twin and gamified disaster response optimization system. It combines a real-time 3D spatial strategy simulation with geospatial mapping, multi-agent emergency logistics, and machine-learning-driven decision support.

The architecture is designed around **Clean Architecture**, **SOLID principles**, and **strict separation of concerns** across a modular monorepo:

- **Local-First & Zero Paid APIs:** Runs completely locally using OpenStreetMap / MapLibre, local PostgreSQL + PostGIS, Redis, Spring Boot, FastAPI/PyTorch, and a Three.js / React Three Fiber 3D engine.
- **Deterministic Simulation Core:** Game rules, hazard propagation, and unit state transitions are isolated from rendering and transport layers via explicit TypeScript interfaces in `simulation-engine/`.
- **Polyglot Micro-Services:** Each runtime (TypeScript/React frontend, Java 21 Spring Boot backend, Python FastAPI/PyTorch AI engine) owns its domain boundary and communicates over typed REST and WebSocket contracts.

---

## 2. Monorepo Topology

```text
CrisisVerse AI/
├── frontend/             # React + TypeScript + Vite + R3F + MapLibre + Zustand UI
├── simulation-engine/    # Shared domain models, interfaces, and deterministic sim contracts
├── backend/              # Java 21 + Spring Boot + PostGIS + Redis + WebSocket server
├── ai-engine/            # Python + FastAPI + PyTorch risk & optimization service
├── infrastructure/       # Docker Compose, containerfiles, GitHub Actions CI/CD
├── docs/                 # Engineering conventions, API specs, design guides
├── tests/                # Cross-system Playwright E2E and integration suites
├── assets/               # 3D models (.glb), textures, and audio assets
├── ARCHITECTURE.md       # This document
├── PROJECT_PLAN.md       # Phased roadmap and milestones
└── DEVELOPMENT_STATUS.md # Live phase-by-phase progress and verification log
```

---

## 3. High-Level System Diagram

```mermaid
flowchart LR
    User["Player / Emergency Planner"] --> FE["Frontend (React + R3F + MapLibre + Zustand)"]
    FE <-->|"REST + WebSockets"| BE["Backend API (Java 21 + Spring Boot)"]
    FE <-->|"Shared Contracts"| SIM["Simulation Engine (TypeScript Core)"]
    BE <-->|"Spatial Queries"| PG["PostgreSQL + PostGIS"]
    BE <-->|"State & PubSub"| RD["Redis Cache"]
    BE <-->|"HTTP / JSON Inference"| AI["AI Engine (Python + FastAPI + PyTorch)"]
    FE -.->|"Map Tiles (Local/OSM)"| OSM["OpenStreetMap / MapLibre Vector Tiles"]
```

---

## 4. Layer Responsibilities

### 4.1 Frontend (`frontend/`)
- **Presentation & 3D Digital Twin:** React Three Fiber (`@react-three/fiber`, `@react-three/drei`, `three`) renders the 3D city/terrain grid, disaster hazards (floods, wildfires, seismic zones), emergency units (ambulances, fire trucks, drones, shelters), and evacuation corridors.
- **2D/3D Geospatial Overlay:** MapLibre GL + OpenStreetMap provides real-world geographic context and coordinate projection.
- **HUD & Command Interface:** Tailwind CSS + Framer Motion + Lucide Icons power the tactical HUD, resource allocation panels, AI advisor feed, and scenario telemetry.
- **Client State:** Zustand stores manage UI state, camera presets, active tool selection, and synchronized simulation snapshots without coupling React components to Three.js render loops.

### 4.2 Simulation Engine (`simulation-engine/`)
- **Domain Contracts:** Defines canonical TypeScript interfaces for `GameState`, `DisasterScenario`, `HazardZone`, `EmergencyUnit`, `ShelterNode`, `EvacuationRoute`, `AIRecommendation`, and `SimulationMetrics`.
- **Service Interfaces:** Defines `ISimulationEngine`, `IAIAdvisorClient`, and `IScenarioRepository` so the frontend can run against a local deterministic mock engine in Phase 1–2 and seamlessly swap to live WebSocket/REST adapters in Phase 3–4 (Dependency Inversion Principle).

### 4.3 Backend (`backend/`)
- **Java 21 & Spring Boot:** Serves scenario catalogs, persists player sessions and spatial entities in **PostgreSQL + PostGIS**, caches active simulation frames in **Redis**, and broadcasts real-time updates over **WebSockets (STOMP)**.
- **Orchestration:** Acts as the authoritative gateway between the frontend and the Python AI engine, enforcing validation, rate limiting, and session state consistency.

### 4.4 AI & Optimization Engine (`ai-engine/`)
- **Python, FastAPI & PyTorch:**
  - **Hazard Risk Forecasting:** Predicts near-term spread of fire/flood/aftershock intensity over spatial grids.
  - **Evacuation & Resource Optimization:** Computes optimal shelter assignments and vehicle dispatch routes under road-blockage and capacity constraints.
  - **Explainable Recommendations:** Returns ranked tactical suggestions with confidence scores and projected casualty/response-time impact.

---

## 5. Communication & Data Flow

1. **Scenario Initialization:** Frontend requests scenario metadata via `GET /api/v1/scenarios` (or loads local deterministic preset when `VITE_ENABLE_MOCK_SIMULATION=true`).
2. **Simulation Tick Loop:**
   - Fixed-timestep simulation ticks (`dt`) advance hazards, unit movement, and population evacuation progress.
   - Telemetry metrics (lives saved, response time, shelter load, infrastructure health) update in Zustand and stream to HUD charts.
3. **AI Advisory Loop:**
   - At configurable intervals or on-demand, the current `GameState` snapshot is sent to `POST /api/v1/ai/recommend`.
   - The AI Engine returns `AIRecommendation[]` which the player can inspect, accept (auto-dispatch), or override.

---

## 6. Security & Engineering Guardrails

- **No Secrets in Client:** Only `VITE_*` public configuration variables are exposed to the browser bundle. Database credentials and internal service tokens remain server-side.
- **Strict Input Validation:** All REST/WebSocket payloads are validated at service boundaries (TypeScript type guards / Zod on client, Bean Validation in Spring Boot, Pydantic in FastAPI).
- **Zero Paid External Dependencies:** Uses open-source map tiles (OpenStreetMap/MapLibre) with graceful offline/grid fallback so the 3D digital twin remains playable without internet access.
