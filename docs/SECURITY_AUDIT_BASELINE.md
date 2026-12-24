# CrisisVerse AI — Security Audit Baseline (Phase 5G)

## 1. Audited Scope
- **Frontend:** React 19.3.1, TypeScript, Vite 8.4.6, Three.js 0.188.0 (`frontend/`)
- **Backend:** Java 21.0.13.1, Spring Boot 3.4.3, Spring Security, Spring Data JPA, Flyway, H2 (`backend/`)

## 2. Baseline Findings & Severity Classification
| ID | Severity | Finding | Remediation Plan |
| :--- | :--- | :--- | :--- |
| SEC-01 | **Medium** | `SecurityConfig` omits explicit `Content-Security-Policy`, `Referrer-Policy`, and `Permissions-Policy` response headers | Add compatible CSP, `Referrer-Policy: no-referrer`, `Permissions-Policy`, and HSTS in prod |
| SEC-02 | **Medium** | Cross-tab refresh coordination relies solely on `BroadcastChannel` without Web Locks | Add `navigator.locks` mutex around token refresh with fallback |
| SEC-03 | **Medium** | `MissionSessionService.completeSession` accepts `Idempotency-Key` without verifying payload hash match | Add payload hash validation / conflict rejection if reused with different outcome |
| SEC-04 | **Low** | 7 `oxlint` warnings (1 unused `err`, 6 `set-state-in-effect` warnings) | Refactor effect state updates & unused catch binding |
| SEC-05 | **Low** | Initial unauthenticated `/api/v1/auth/refresh` probe logs a 401 in browser console | Document expected probe behavior or check session hint |
| SEC-06 | **Info** | `docs/ALGORITHM_COMPLEXITY_REFERENCE.md` should note lazy-heap duplicate memory `O(V + E)` for Dijkstra/A* and general vs unit Dinic complexity | Update complexity reference doc |
| SEC-07 | **Info** | Distributed rate limiting & immediate stateless JWT revocation deferred until Redis phase | Document explicitly in `SECURITY_AUDIT_REPORT.md` |

## 3. Baseline Verification Status
- `npm audit --omit=dev`: `0 vulnerabilities`
- Backend tests: `28/28` passing (`84.4%` line, `61.3%` branch)
- Frontend tests: `39/39` passing
