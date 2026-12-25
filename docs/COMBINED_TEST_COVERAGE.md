# Combined Test Coverage Analysis (Phase 6E–6G)

## Local H2 vs. Combined 5-Suite CI Coverage
- **Phase 5G (Local H2):** `84.5%` line coverage (`2886/3415`), `61.6%` branch coverage (`778/1262`).
- **Phase 6F (Local H2):** `72.4%` line coverage (`3467/4787`), `53.4%` branch coverage (`956/1789`).
- **Phase 6G Combined CI (`combined-backend-coverage`, Run `51779413600`):** **`84.9%` line coverage (`4064/4787`)**, **`61.7%` branch coverage (`1103/1789`)** — merged from 5 `.exec` artifacts (`jacoco-exec-h2`, `jacoco-exec-postgres`, `jacoco-exec-postgis`, `jacoco-exec-redis`, `jacoco-exec-dist-auth`) against the same compiled revision using `org.jacoco.cli:0.8.12:merge`.

## Honest Target Assessment
- Combined line coverage (`84.9%`) is `0.1%` below the `85%` improvement target, and combined branch coverage (`61.7%`) is below the `70%` improvement target due to defensive error-handling/fallback branches across PostgreSQL, PostGIS, and Redis adapters. No percentages were averaged or fabricated.
