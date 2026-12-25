# CrisisVerse AI — Generalization Evaluation (`FINAL_HOLDOUT_SEEDS`)

Evaluated on previously unseen `FINAL_HOLDOUT_SEEDS` (`4000..4001`) at Difficulty Level `4`, `severity_multiplier=1.4` (`10` episodes/agent):

| Agent / Model | Mean Reward | 95% Bootstrap CI | Success Rate | Rescue Rate | Casualty Rate |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `random-unmasked-v1` | `-179.911` | `[-201.35, -157.46]` | `0.0%` | `41.11%` | `44.84%` |
| `masked-random-v1` | `+94.970` | `[+78.27, +112.03]` | `100.0%` | `71.42%` | `28.58%` |
| `greedy-rescue-v1` | `+175.008` | `[+167.42, +182.82]` | `100.0%` | `87.48%` | `12.52%` |
| `strategic-heuristic-v1` | `+193.738` | `[+187.99, +199.21]` | `100.0%` | `89.80%` | `10.20%` |
| `maskable-ppo-v1` (`1024` smoke) | `-66.740` | `[-101.83, -12.80]` | `10.0%` | `46.45%` | `40.67%` |

- **Sim-to-Game Transfer Limitation:** Policies trained on the simplified 12-node MDP do not transfer directly to the 36-node 3D Bengaluru city without Phase 7D/7E domain adaptation.
