# CrisisVerse AI — Typed API Client Architecture (`apiClient.ts`)

- **Configurable Base URL:** `VITE_API_BASE_URL` (`http://localhost:8080/api/v1` default).
- **Single-Flight Refresh:** `runSingleFlightRefresh()` shares one in-flight `/auth/refresh` promise across concurrent `401` responses.
- **Safe Retries:** Retries once after refresh only for idempotent methods (`GET`, `PUT`, `DELETE`) or requests carrying an `Idempotency-Key`.
- **Timeouts & Cancellation:** `AbortController` + configurable `timeoutMs` (`12,000 ms` default) + `X-Correlation-Id` per request.
- **Structured Errors:** Parses Spring Boot `ProblemDetail` (`400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`, `503`) into typed `ApiError` instances.
