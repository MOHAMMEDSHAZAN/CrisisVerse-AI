# CrisisVerse AI — Full-Stack Integration Architecture

## Overview
CrisisVerse AI integrates a React 19 + TypeScript + Three.js frontend (`http://localhost:5173`) with a Java 21 Spring Boot 3.4.3 backend (`http://localhost:8080/api/v1`), while keeping the deterministic TypeScript simulation engine (`simulation-engine/`) as an offline-capable local core.

## Authentication & Session Sequence
```mermaid
sequenceDiagram
    participant UI as React Frontend
    participant Store as useAuthStore (Memory)
    participant API as Spring Boot Backend
    UI->>Store: login / register
    Store->>API: POST /api/v1/auth/login (credentials: include)
    API-->>Store: 200 OK { accessToken, user } + Set-Cookie cv_refresh_token (HttpOnly)
    UI->>API: Protected API Call (Authorization: Bearer accessToken)
    API-->>UI: 401 Unauthorized (Expired)
    UI->>API: GET /api/v1/auth/csrf (credentials: include)
    API-->>UI: 200 OK { headerName, token } + XSRF-TOKEN cookie
    UI->>API: POST /api/v1/auth/refresh (Single-Flight + X-XSRF-TOKEN)
    API-->>Store: 200 OK { new accessToken } + rotated cookie
```

## Verified vs Unverified Gameplay
- Client-reported mission completions, cloud saves, replays, and alternate timelines are stored with `verificationStatus = UNVERIFIED`.
- Authoritative XP, achievements, and competitive rankings require future server-side deterministic replay verification.
