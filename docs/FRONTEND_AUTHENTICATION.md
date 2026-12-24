# CrisisVerse AI — Frontend Authentication & Security

- **In-Memory Access Tokens:** `useAuthStore` stores `accessToken` strictly in memory (Zustand state). Never persisted to `localStorage` or `IndexedDB`.
- **HttpOnly Refresh Cookie:** `cv_refresh_token` is managed by the backend and sent automatically via `credentials: 'include'`.
- **CSRF Protection:** `apiClient.ts` fetches `GET /api/v1/auth/csrf` and attaches `X-XSRF-TOKEN` on cookie-authenticated `POST /api/v1/auth/refresh` and `/api/v1/auth/logout`.
- **Cross-Tab Coordination:** `BroadcastChannel('crisisverse_auth')` synchronizes logout and token updates across tabs without racing refresh token rotation.
- **Guest Mode Isolation:** Logging out or dismissing `SessionExpiredDialog` clears private account state without erasing local `localStorage` guest saves.
