# Counterfactual Decision Analysis (`CounterfactualAnalysisService`)

## Overview
`ai-engine/app/explainability/counterfactual_service.py` answers *"What if a different valid action had been chosen at this step?"* using isolated rollouts on the 12-node `CrisisVerse-DisasterResponse-v0` MDP.

## Execution Flow
1. Accepts an observation / scenario seed, a proposed alternative action index (or top alternative), and a bounded rollout horizon (up to `25` steps).
2. Clones/resets an isolated `CrisisVerseEnv` instance at the requested seed so no active game state is mutated.
3. Steps the baseline policy (`baseline_action`) vs the counterfactual action (`counterfactual_action`) for up to `25` deterministic steps, respecting `action_masks`.
4. Returns comparative metrics:
   - `baselineReward` vs `counterfactualReward`
   - `rewardDelta`
   - `baselineRescued` vs `counterfactualRescued`
   - `baselineCasualties` vs `counterfactualCasualties`
   - `summary` explaining whether the alternative action improved or worsened outcomes.

## Scope & Limitations
- Counterfactual rollouts run exclusively on the 12-node MDP (`CrisisVerse-DisasterResponse-v0`) and are explicitly labeled as such; they are never projected onto the 36-node Bengaluru city graph.
- Exposed via `POST /api/v1/counterfactuals/evaluate` (Python) and `POST /api/v1/ai/counterfactuals/evaluate` (Java).
