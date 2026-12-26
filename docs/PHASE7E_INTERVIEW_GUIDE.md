# Phase 7E Technical Interview Guide

## Key Engineering Talking Points

### 1. Diagnosing & Fixing RL Policy Regression
- **Symptom**: 50k-step `MaskablePPO` scored worse (`76.83%` L2 rescue) than the 12k-step pilot (`92.99%`).
- **Evidence**: `training_metrics.csv` showed validation peaked at `25,000` steps (`100%` rescue, `0%` casualty) before drifting at `37.5k–50k`. `evaluate_models.py` loaded `final.zip` instead of `best_val.zip`, and `eval_interval_steps = timesteps // 4` prevented curriculum progression past L2.
- **Fix**: Best-validation checkpoint selection, `timesteps // 8` evaluation cadence, linear LR decay, and disjoint `PHASE7E_HOLDOUT_SEEDS` (`6000..6049`).

### 2. Explainable AI & Counterfactuals Without Fake Data
- `FeatureAttributionService` uses deterministic grouped feature ablation respecting `action_masks`.
- `CounterfactualAnalysisService` runs isolated 12-node `CrisisVerseEnv` rollouts (up to 25 steps) rather than fabricated scores.
- `ExplanationValidator` enforces non-empty limitations and explicit `recommendationSource` disclosure.

### 3. Production Safety & Auditability
- `HybridRecommendationEngine` keeps `heuristic-urgency-dispatch-v1` active for 36-node gameplay and blocks 12-node experimental policies from leaking into 36-node dispatch.
- Java `DecisionExplanationService` persists every decision explanation to `ai_decision_audits` (`V8__ai_decision_audit.sql`) and provides a Java-level heuristic fallback if Python is unavailable.
- Fixed a subtle JPA commit-time exception leak (`TransactionSystemException` / `JpaSystemException` wrapping `ConstraintViolationException`) in `GlobalExceptionHandler` so concurrent revocation/duplicate conflicts deterministically return HTTP `409` instead of `500`.
