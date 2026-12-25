# CrisisVerse AI — RL Environment Benchmarks

Measured locally via `python scripts/benchmark_environment.py --steps 500` (Python `3.13.7`, Gymnasium `1.0.0`, NumPy `2.2.1`, warmup `25` steps, `tracemalloc` enabled during single-env measurement):

| Metric | Measured Value |
| :--- | :---: |
| Environment Init | `1.9177 ms` |
| `reset()` Mean Latency (20 runs) | `4.1787 ms` |
| `step()` Mean Latency (500 steps) | `5.1684 ms` |
| `step()` P95 Latency | `8.1291 ms` |
| Observation Encode Mean | `2.4021 ms` |
| Action Mask Mean | `0.9463 ms` |
| Single-Env Throughput (with `tracemalloc`) | `193.48 steps/sec` |
| Episode Runner Throughput (no `tracemalloc`) | `843 – 1,045 steps/sec` |
| `SyncVectorEnv` (4 parallel envs) | `651.70 steps/sec` |
| Peak Traced Memory | `63.48 KB` |
