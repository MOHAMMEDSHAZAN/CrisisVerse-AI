# CrisisVerse AI — Simulation Engine

**Purpose:** Deterministic, decoupled simulation core and shared domain contracts (TypeScript) used by the frontend digital twin and synchronized with backend/AI services.

## Status
Phase 1: Shared game-state models, disaster/hazard types, unit/resource schemas, and module interfaces defined in `src/`.

## Structure
- `src/types/` — Shared game-state, hazard, unit, infrastructure, and telemetry interfaces
- `src/contracts/` — Service boundary interfaces (SimulationRunner, AIAdvisorClient, MapDataProvider)
- `src/index.ts` — Barrel export
