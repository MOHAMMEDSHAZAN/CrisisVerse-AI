# Explainable AI Architecture (Phase 7E)

## Overview
CrisisVerse AI provides transparent, deterministic, and falsifiable decision explanations for emergency dispatch recommendations. Explanations are served by the Python FastAPI AI engine (`ai-engine/app/explainability/`), audited by the Java Spring Boot backend (`DecisionExplanationService`, `AiDecisionAudit`), and visualized in the frontend Explainable AI Lab (`ExplainableAiModal.tsx`).

## Core Components

### 1. `DecisionExplainer` & `HeuristicExplanationProvider` (`decision_explainer.py`)
- Produces a structured explanation payload for `ObservationStateV1`:
  - `decisionId`, `modelId`, `modelVersion`, `recommendationSource`, `fallbackUsed`
  - `selectedAction`: `actionId`, `actionType`, `unitId`, `targetId`, `summary`
  - `alternatives`: Top-5 ranked valid actions from `ActionRankingService`
  - `relevantFeatures`: Ranked feature attribution factors from `FeatureAttributionService`
  - `explanationMethod`: `"DETERMINISTIC_RULE_DECOMPOSITION"` (for heuristic) or `"ACTION_MASKED_FEATURE_ABLATION"`
  - `compatibilityStatus`: `"COMPATIBLE_WITH_36_NODE_AND_12_NODE"` (heuristic) or `"EXPERIMENTAL_12_NODE_ONLY"` (neural)
  - `limitations`: Explicit disclosure of scope and constraints

### 2. `ExplanationValidator` (`decision_explainer.py`)
- Validates every generated explanation before returning it to callers:
  - Ensures `selectedAction.actionId` is non-empty.
  - Ensures `recommendationSource` is an explicit known source (`HEURISTIC_RULE_ENGINE`, `NEURAL_POLICY`, `HYBRID_SAFE_POLICY`, `HEURISTIC_FALLBACK`, `JAVA_HEURISTIC_FALLBACK`).
  - Ensures `limitations` is non-empty so users are never misled about model scope.

### 3. Java Audit Trail (`V8__ai_decision_audit.sql`)
- Every call to `/api/v1/ai/explanations/decision` and `/api/v1/ai/explanations/compare` records an immutable `ai_decision_audits` row containing `id`, `player_id`, `seed`, `selected_action_id`, `recommendation_source`, `model_version`, `explanation_method`, `fallback_used`, and `created_at`.
- Players can inspect their own decision history via `GET /api/v1/ai/explanations/history`.
