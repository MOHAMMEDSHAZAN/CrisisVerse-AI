# CrisisVerse AI — Local Load Test Report

> **Environment:** Local Windows host, Java `21.0.13.1`, Spring Boot `3.4.3`, H2 file-backed DB (`localhost:8080`). Controlled runner: `tests/load/load_test.mjs` (`GET /api/v1/campaign/missions`, 20 requests/VU). Local H2 numbers are not production scalability guarantees.

| Virtual Users | Total Requests | Throughput (RPS) | Median (ms) | P95 (ms) | P99 (ms) | OK | 429 | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `1` | `20` | `54.2` | `13.03` | `18.06` | `18.06` | `20` | `0` | `0` |
| `5` | `100` | `192.4` | `18.06` | `61.54` | `74.06` | `100` | `0` | `0` |
| `10` | `200` | `379.5` | `20.19` | `49.55` | `63.28` | `200` | `0` | `0` |
| `25` | `500` | `513.9` | `34.34` | `135.30` | `166.09` | `500` | `0` | `0` |
