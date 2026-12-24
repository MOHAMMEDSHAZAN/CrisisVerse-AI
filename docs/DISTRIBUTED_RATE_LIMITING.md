# Distributed Rate Limiting (`RedisRateLimiter`)

## Atomic Lua Token Bucket
`RedisRateLimiter` executes a server-side Lua script using `redis.call('TIME')` so read, refill, consume, and `EXPIRE` occur atomically across multiple backend instances without client clock skew.

## Policy Groups (`RateLimitPolicyRegistry`)
| Group | Capacity | Refill / sec | Fail-Closed | Endpoints |
|---|---:|---:|---|---|
| `AUTH_REGISTER` | 15 | 0.25 | Yes | `POST /api/v1/auth/register` |
| `AUTH_LOGIN` | 30 | 0.50 | Yes | `POST /api/v1/auth/login` |
| `AUTH_REFRESH` | 40 | 0.67 | Yes | `POST /api/v1/auth/refresh` |
| `AUTH_PASSWORD_CHANGE` | 10 | 0.17 | Yes | `POST /api/v1/auth/change-password` |
| `OPTI_ROUTE` | 120 | 2.00 | Yes | `POST /api/v1/optimization/route*` |
| `OPTI_ASSIGN` | 90 | 1.50 | Yes | `POST /api/v1/optimization/assign*` |
| `OPTI_FLOW` | 60 | 1.00 | Yes | `POST /api/v1/optimization/evacuation-flow` |
| `OPTI_KNAPSACK` | 90 | 1.50 | Yes | `POST /api/v1/optimization/allocate-supplies` |
| `SPATIAL_NEARBY` | 120 | 2.00 | Yes | `GET /api/v1/spatial/facilities/nearby` |
| `SPATIAL_INTERSECTION` | 60 | 1.00 | Yes | `POST /api/v1/spatial/intersections`, `/disaster-impact` |
| `SPATIAL_ROUTE` | 90 | 1.50 | Yes | `POST /api/v1/spatial/route` |
| `SAVE_UPLOAD` | 60 | 1.00 | No | `POST/PUT /api/v1/saves*` |
| `REPLAY_UPLOAD` | 30 | 0.50 | No | `POST /api/v1/replays` |
| `TIMELINE_UPLOAD` | 45 | 0.75 | No | `POST /api/v1/timelines` |
| `API_GENERAL` | 240 | 4.00 | No | Other `/api/v1/**` routes |
