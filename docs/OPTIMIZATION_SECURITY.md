# CrisisVerse AI — Optimization Security & Resource Protection

- **Authentication:** All `/api/v1/optimization/**` routes require Bearer JWT (`SecurityConfig`).
- **Rate Limiting:** Per-user sliding window (`rateLimitPerMinute = 120` default, returning `429 Too Many Requests`).
- **Bounded Concurrency:** `Semaphore(16)` prevents thread/CPU exhaustion (`503 Service Unavailable` when saturated).
- **Pre-Allocation Bounds:** Rejects oversized graphs (`maxGraphNodes=12000`, `maxGraphEdges=50000`), matrices (`100x100`), flow networks (`5000` nodes), knapsack inputs (`500` items, `50000` capacity), and spatial sets (`10000` points) before allocating large structures.
- **No Progression Bypass:** Optimization results never grant XP, achievements, or competitive rankings.
