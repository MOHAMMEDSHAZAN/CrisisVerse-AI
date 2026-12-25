# CrisisVerse AI — AI Model Comparison (Run `51825557047`)

Evaluated under identical Level 2 conditions (`EVAL_SEEDS`, `10` episodes/agent, `5` scenarios):

| Agent / Model | Mean Reward | Median | Success Rate | Rescue Rate | Casualty Rate | Invalid Rate |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `random-unmasked-v1` | `-93.855` | `-94.707` | `60.0%` | `60.90%` | `36.01%` | `76.85%` |
| `masked-random-v1` | `+128.219` | `+117.934` | `100.0%` | `89.54%` | `10.46%` | `0.0%` |
| `greedy-rescue-v1` | `+172.553` | `+161.680` | `100.0%` | `100.0%` | `0.0%` | `0.0%` |
| `strategic-heuristic-v1` | `+171.477` | `+160.266` | `100.0%` | `100.0%` | `0.0%` | `0.0%` |
| `maskable-ppo-v1` (`1024` smoke) | `+136.020` | `+154.337` | `80.0%` | `94.00%` | `6.00%` | `0.0%` |

- **Model Selection Outcome:** `qualified=False`, `fallbackPolicy="heuristic-urgency-dispatch-v1"`. Smoke-trained `MaskablePPO` outperformed `masked-random-v1` (`+136.02` vs `+128.22`) with `0.0%` invalid actions, while `greedy-rescue-v1` and `strategic-heuristic-v1` remain stronger than a 1,024-step smoke policy.
