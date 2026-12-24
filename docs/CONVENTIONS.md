# CrisisVerse AI — Engineering Conventions & Design Tokens

## 1. Code & Architecture Conventions (SOLID)
- **Single Responsibility:** Keep 3D scene meshes (`components/scene/`), HUD overlays (`components/hud/`), state stores (`store/`), and simulation logic (`simulation-engine/`) strictly separated.
- **Open/Closed & Dependency Inversion:** UI components depend on interfaces (`ISimulationEngine`, `IAIAdvisorClient`) rather than concrete network or mock implementations.
- **TypeScript Strictness:** `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`. Avoid `any`; use discriminated unions for hazards, unit types, and simulation statuses.
- **Naming:**
  - Components: `PascalCase.tsx`
  - Hooks: `useCamelCase.ts`
  - Stores: `useXxxStore.ts`
  - Types/Interfaces: `PascalCase` in `simulation-engine/src/types/`

## 2. Design Tokens (Tactical Digital Twin Theme)
All UI surfaces use a high-contrast dark command-center palette defined in `frontend/src/styles/tokens.css` and mapped into Tailwind CSS:
- **Backgrounds:**
  - `--cv-bg-canvas`: `#070b14` (deep command void)
  - `--cv-bg-surface`: `#0f172a` (slate panel)
  - `--cv-bg-elevated`: `#1e293b` (interactive card)
- **Text:**
  - `--cv-text-primary`: `#f8fafc`
  - `--cv-text-secondary`: `#94a3b8`
  - `--cv-text-muted`: `#64748b`
- **Semantic & Hazard Accents:**
  - `--cv-accent-cyan`: `#06b6d4` (digital twin / telemetry / AI)
  - `--cv-accent-emerald`: `#10b981` (safe / evacuated / nominal)
  - `--cv-accent-amber`: `#f59e0b` (warning / resource strain)
  - `--cv-accent-crimson`: `#ef4444` (critical hazard / emergency)
- **Typography:** `Inter` / system sans for UI, `JetBrains Mono` / monospace for coordinates, timers, and telemetry readouts.
