# CrisisVerse AI — Project Plan

## Overview
CrisisVerse AI is built incrementally across six structured phases so that every milestone produces a verifiable, runnable increment.

---

## Phase 1: Foundation, Architecture & Frontend Shell (Current)
- [x] Inspect workspace and local toolchain
- [x] Scaffold modular monorepo (`frontend/`, `backend/`, `ai-engine/`, `simulation-engine/`, `infrastructure/`, `docs/`, `tests/`, `assets/`)
- [x] Initialize React + TypeScript + Vite frontend with Three.js, R3F, Drei, Tailwind CSS, Framer Motion, Lucide, Zustand, Vitest
- [x] Configure TypeScript strictness, ESLint, Prettier, and `.env.example`
- [x] Define shared simulation domain models and module interfaces in `simulation-engine/`
- [x] Establish reusable design tokens and tactical HUD conventions
- [x] Verify frontend build, lint, unit tests, and local dev server

## Phase 2: Playable 3D Digital Twin & Local Simulation Core (Completed)
- [x] Interactive 3D city/terrain digital twin in React Three Fiber
- [x] Deterministic flood propagation, emergency vehicle routing, and Operation Rising Waters
- [x] Save/resume, tutorial, and mission outcome screens

## Phase 3: Advanced Disaster Intelligence & Algorithm Optimization (Completed)
- [x] Modular multi-disaster engine (Flood, Earthquake, Urban Fire, Infrastructure/Power)
- [x] Signature Butterfly Effect Causal Graph (DAG) & interactive visualizer
- [x] BinaryMinHeap, Dijkstra, A*, BFS, DFS & interactive Algorithm Lab
- [x] Priority-queue scheduler, Hungarian algorithm allocator & explainable rule-based advisor
- [x] 5 Campaign Missions, Sandbox Scenario Editor & Save v3 migration

## Phase 4: Temporal Simulation, Alternate Realities & Human vs AI (Completed)
- [x] Event-sourced command log, PRNG state capture, FNV-1a checksums & checkpoints
- [x] Crisis Replay, Time Travel state restoration & Alternate Reality counterfactual engine
- [x] 4 Autonomous Agents (Random, Greedy, Hungarian, Strategic), Human vs AI Championship & Agent Tournament
- [x] Decision Coach, Adaptive Difficulty, IndexedDB temporal storage & deduplicated achievements

## Phase 3: Java 21 Spring Boot Backend & Spatial Persistence
- Initialize Spring Boot (Java 21) project in `backend/`
- Configure PostgreSQL + PostGIS spatial schema and Redis caching
- Implement REST APIs for scenarios, sessions, and leaderboards
- Implement WebSocket/STOMP real-time simulation sync
- Add JUnit 5 unit and integration tests

## Phase 4: Python FastAPI + PyTorch AI Optimization Engine
- Initialize FastAPI + PyTorch service in `ai-engine/`
- Implement hazard spread forecasting model and multi-objective resource/evacuation optimizer
- Integrate AI Advisor recommendations into the frontend tactical HUD
- Add Pytest model and API contract tests

## Phase 5: Infrastructure, CI/CD & Cross-System Testing
- Create Dockerfiles and `docker-compose.yml` for full-stack local orchestration (Frontend, Backend, AI Engine, PostGIS, Redis)
- Set up GitHub Actions workflows for lint, typecheck, unit tests, and builds
- Add Playwright E2E test suite in `tests/e2e/`

## Phase 6: Polish, Educational Scenarios & Release Readiness
- Add curated real-world-inspired disaster scenarios (Coastal Flood, Urban Earthquake, Wildfire Corridor)
- Add after-action educational debriefing reports and replay analytics
- Performance profiling (60 FPS target in 3D scene) and accessibility audit
