# CrisisVerse AI — Baseline Agent Evaluation (Phase 7B)

All baseline agents are **untrained** (`is_trained_rl = False`) and evaluated identically via `scripts/run_baselines.py --episodes-per-scenario 4 --difficulty 2` across all 5 scenarios (`20` episodes/agent on held-out `EVAL_SEEDS[0..3]`):

| Agent ID | Mean Reward | Median | Std Dev | Success Rate | Rescue Rate | Casualty Rate | Invalid Action Rate | Mean Steps |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `random-unmasked-v1` | `-105.140` | `-130.438` | `72.607` | `45.0%` | `56.74%` | `37.47%` | `78.02%` | `48.50` |
| `masked-random-v1` | `+134.592` | `+135.024` | `20.747` | `100.0%` | `91.10%` | `8.90%` | `0.0%` | `28.85` |
| `greedy-rescue-v1` | `+172.080` | `+161.199` | `18.061` | `100.0%` | `100.0%` | `0.0%` | `0.0%` | `20.50` |
| `strategic-heuristic-v1` | `+170.340` | `+160.002` | `17.196` | `100.0%` | `99.80%` | `0.20%` | `0.0%` | `20.75` |

### Key Findings
- **Action Masking Impact:** Masking illegal actions alone raises random policy mean reward from `-105.14` (`78.02%` invalid actions) to `+134.59` (`100%` mission completion at Level 2).
- **Heuristic Oscillation Discovery:** Initial testing revealed that allowing `greedy` / `strategic` heuristics to redirect `EN_ROUTE` vehicles every step caused redirect oscillation (`0%` rescue rate). Restricting new task dispatches to `IDLE` units resolved the oscillation.
- **Greedy vs Strategic at Level 2:** `greedy-rescue-v1` slightly outperformed `strategic-heuristic-v1` (`172.08` vs `170.34`) at Difficulty 2 because `strategic-heuristic-v1` spends occasional turns allocating supplies (`ALLOCATE_SUPPLIES`), which costs `4.0` budget and 1 tick when resources are already sufficient.
