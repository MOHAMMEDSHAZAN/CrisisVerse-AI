# CrisisVerse AI — Authentication REST API Reference

Base URL: `http://localhost:8080/api/v1`

## Endpoints
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/auth/csrf` | Public | Issues `XSRF-TOKEN` cookie and token value for cookie-auth calls |
| `POST` | `/auth/register` | Public | Registers a `PLAYER` account, returns JWT + sets `cv_refresh_token` cookie |
| `POST` | `/auth/login` | Public | Authenticates via username or email, returns JWT + sets `cv_refresh_token` cookie |
| `POST` | `/auth/refresh` | Cookie + CSRF | Rotates `cv_refresh_token` and issues a new JWT access token |
| `POST` | `/auth/logout` | Cookie + CSRF | Revokes the current refresh token and clears `cv_refresh_token` |
| `GET` | `/auth/me` | Bearer JWT | Returns current authenticated `UserAccountView` |
| `POST` | `/auth/change-password` | Bearer JWT | Verifies current password, updates hash, revokes all refresh tokens |
| `GET` | `/admin/status` | Bearer (`ADMIN`) | Minimal RBAC verification endpoint (returns 403 for `PLAYER`) |

## Example Registration Request (Dummy Credentials)
```json
POST /api/v1/auth/register
{
  "username": "demo_responder",
  "email": "demo_responder@example.com",
  "displayName": "Demo Responder",
  "password": "DemoPassword!2026"
}
```
