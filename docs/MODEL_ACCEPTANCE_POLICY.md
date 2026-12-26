# CrisisVerse AI — Model Acceptance Policy

Experimental RL models must pass all acceptance thresholds on held-out evaluation before replacing `heuristic-urgency-dispatch-v1`:
- `rescue_rate >= 0.90`
- `casualty_rate <= 0.10`
- `mission_success_rate >= 0.85`
- `invalid_action_rate <= 0.05` (`0.0%` required for masked neural candidates)
- If no neural candidate qualifies across all difficulty levels, `heuristic-urgency-dispatch-v1` remains the active default recommendation policy and neural models are offered strictly as `EXPERIMENTAL NEURAL AGENT` options inside the compatible 12-node Training Arena.
