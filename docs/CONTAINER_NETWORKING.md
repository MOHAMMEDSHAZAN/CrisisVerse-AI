# Container Networking & Isolation

- **`gateway_net`** (`bridge`): Connects `frontend-gateway`, `backend-a`, and `backend-b`.
- **`data_net`** (`bridge`, `internal: true`): Connects `backend-a`, `backend-b`, `postgres-postgis`, `redis-cache`, and `redis-security`.
- **Boundary Enforcement**:
  - `frontend-gateway` cannot reach PostgreSQL or Redis directly.
  - PostgreSQL and Redis ports are not published to the host.
  - Only `frontend-gateway` publishes `${GATEWAY_PORT:-8080}:8080`.
