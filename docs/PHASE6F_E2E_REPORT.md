# CrisisVerse AI — Phase 6F Full-Stack Playwright E2E Report

**Environment:** GitHub Actions Linux Runner (`ubuntu-latest`), 6-Service Docker Compose Stack (`http://localhost:8080` via Nginx)  
**Workflow Run:** `51754438948` (Commit `5c1705b`)  
**Script:** `tests/e2e/verify_phase6f.mjs` (Headless Chromium with SwiftShader WebGL)

---

## 1. Verified Scenarios (`6/6 PASS`)

| Step | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Main Menu & 3D WebGL Backdrop | **PASS** | `CRISISVERSE AI` heading + WebGL `<canvas>` (`>100x100`) rendered; `artifacts/ci-phase6f/screenshots/phase6f_main_menu.png` |
| 2 | User Registration & Login via Gateway | **PASS** | Disposable user registered via `POST /api/v1/auth/register` (`201`) and authenticated on Main Menu |
| 3 | Player Dashboard & Security Sessions Modal | **PASS** | `PLAYER COMMAND DASHBOARD` and `Sessions & Security` (`CURRENT` session) verified; `phase6f_security_sessions.png` |
| 4 | Spatial Intelligence Lab (Real PostGIS) | **PASS** | `POSTGIS` spatial query panel verified via Nginx -> Backend -> PostGIS; `phase6f_spatial_lab.png` |
| 5 | Cross-Tab Refresh & Logout | **PASS** | Second tab restored session via `POST /api/v1/auth/refresh` (`200`, with CSRF retry) and cleared session on `tab1` `Logout` (`204`) |
| 6 | Guest Gameplay & 3D Tactical HUD | **PASS** | `Operation Rising Waters` launched; lazy-loaded 3D Digital Twin `<canvas>` (`>500x300`) rendered; `phase6f_tactical_hud.png` |

---

## 2. Console Errors & Root-Cause Fixes Applied
- **`PLAYWRIGHT_CONSOLE_ERRORS=3`:** Expected `401`/`403` console messages logged by Chromium when an unauthenticated browser tab attempts initial `POST /api/v1/auth/refresh` (with `403` CSRF single-retry on stale cookie/token) before falling back to Guest mode.
- **Root-Cause Fixes Verified in CI:**
  1. `tests/e2e/verify_compose_stack.mjs`: Replaced brittle single-header `set-cookie` splitting with a standards-compliant `CookieJar` (`getSetCookie()`, path matching, expiration/deletion) and fresh CSRF token fetch before `logout`.
  2. `frontend/src/api/apiClient.ts`: Added `cache: 'no-store'` on `GET /api/v1/auth/csrf` and a single automatic retry after `clearCachedCsrfToken()` when a `requiresCsrf` request hits HTTP `403`.
  3. `tests/e2e/verify_phase6f.mjs`: Updated modal close selectors, `domcontentloaded` navigation waits, and `waitForFunction` for the lazy-loaded 3D mission canvas.
