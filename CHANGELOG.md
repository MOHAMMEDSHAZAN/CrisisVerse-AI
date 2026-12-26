# Changelog

All notable changes to **CrisisVerse AI** are documented in this file.

## [1.1.0] — 2026-12-26 (Phase 14 Product Polish & Live Validation)
- Verified and enabled live GitHub Pages static WebGL demo at `https://mohammedshazan.github.io/CrisisVerse-AI/` with automatic `main` deployment in `.github/workflows/pages-demo.yml`.
- Added `STATIC_DEMO` runtime detection in `useBackendHealth.ts`, `ConnectionBadge.tsx`, and `App.tsx` so static Pages builds never emit spurious `/api/v1/health` or `/api/v1/auth/refresh` console errors.
- Added animated `TacticalLoadingScreen.tsx`, optional ambient tactical background synth in `audioManager.ts`, live `GFX: LOW|MEDIUM|HIGH · FPS` HUD control in `TacticalHud.tsx`, and updated `MainMenu.tsx` platform module cards.
- Bumped Android release metadata to `versionCode = 1100`, `versionName = "1.1.0"`.
- Added `phase14Polish.test.ts`, `tests/e2e/verify_phase14.mjs`, and `docs/LINKEDIN_AND_STAR_PORTFOLIO.md`.

## [1.0.0] — 2026-12-26 (Phase 13 Final Release)
- Upgraded GitHub Actions workflows (`checkout@v7`, `setup-node@v7`, `setup-java@v6`, `setup-python@v7`, `upload-artifact@v7`, `download-artifact@v8`, `setup-gradle@v6`) to eliminate Node 20 deprecation warnings.
- Fixed `Combined Backend JaCoCo Coverage` Maven plugin coordinates in `.github/workflows/ci.yml`.
- Added `.github/workflows/pages-demo.yml` for zero-cost static WebGL demo deployment on GitHub Pages.
- Added `.env.production.example` for reproducible Docker Compose deployment without hardcoded secrets.
- Bumped Android release metadata to `versionCode = 1000`, `versionName = "1.0.0"`.
- Added `tests/e2e/verify_phase13.mjs` and comprehensive portfolio, deployment, architecture, security, performance, AI evaluation, and interview documentation under `docs/` and `README.md`.

## [0.12.0] — 2026-12-26 (Phase 12)
- Added Flyway `V11__performance_indexes_and_audit.sql`, `Phase12SecurityHardeningTests.java`, Prometheus/Grafana monitoring configs, operational runbooks, threat model, and mobile performance budgets.

## [0.11.0] — 2026-12-26 (Phase 11)
- Added Android Kotlin + `WebViewAssetLoader` client (`com.crisisverse.ai`) and `android-ci.yml`.

## [0.10.0] — 2026-12-26 (Phase 10)
- Added authoritative STOMP WebSocket multiplayer, multi-instance match ownership, and reconnection/recovery.

## [0.9.0] — 2026-12-26 (Phase 9)
- Added experimental GNN, MARL, GRU disaster forecaster, and XAI attribution modules.

## [0.8.0] — 2026-12-26 (Phase 8)
- Added Bengaluru Indiranagar–Ulsoor 3D Digital Twin (`bengaluru-indiranagar-v1`, `blr-graph-v1`).

## [0.7.0] — 2026-12-26 (Phase 7)
- Added Python FastAPI AI engine, Gymnasium RL environment, MaskablePPO training pipeline, and XAI/heuristic fallback.

## [0.6.0] — 2026-12-26 (Phase 6)
- Added PostgreSQL 16 + PostGIS 3.4, dual isolated Redis 7.4.12, 6-service Docker Compose, Nginx, and DR backup/restore drills.

## [0.5.0] — 2026-12-25 (Phases 1–5)
- Completed 3D Three.js simulation, 5 campaign missions, Butterfly Effect, Crisis Replay, Alternate Timelines, Human vs AI, and Java 21 Spring Boot backend.
