# CrisisVerse AI — Inference Benchmarks (Run `51825557047`)

Measured on GitHub Actions Linux (`4` vCPU, `torch==2.5.1+cpu`, `sb3==2.6.0`) via `scripts/benchmark_inference.py`:

| Metric | Value |
| :--- | :---: |
| Model ID | `maskable-ppo-v1` (`MASKABLE_PPO`) |
| Checkpoint Size | `1,421,571` bytes (`1.36 MB`) |
| Model Load Latency | `10,257.064 ms` (cold import + zip load) |
| Cold Inference Latency | `2.419 ms` |
| Warm Median Latency (`100` runs) | `1.228 ms` |
| Warm P95 Latency (`100` runs) | `1.316 ms` |
| Peak Traced Memory | `146,088.69 KB` |
