# Multi-Container Deployment & Startup Coordination

- `backend-a` runs with `SPRING_FLYWAY_ENABLED=true` after `postgres-postgis`, `redis-cache`, and `redis-security` report healthy.
- `backend-b` depends on `backend-a` (`condition: service_healthy`) and runs with `SPRING_FLYWAY_ENABLED=false`, preventing Flyway lock races and duplicate seed execution (`CampaignDataSeeder`, `AchievementDataSeeder`, `SpatialDataSeeder`).
- Both containers share the exact same `crisisverse-backend:phase6f` image and `JWT_SECRET`.
