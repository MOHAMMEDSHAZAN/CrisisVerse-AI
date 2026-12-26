# Feature Attribution Methodology (`FeatureAttributionService`)

## Implementation
`ai-engine/app/explainability/feature_attribution.py` implements `FeatureAttributionService`, which computes deterministic, grouped feature-ablation attributions for `ObservationStateV1` observations while strictly respecting valid `action_masks`.

## Feature Groups
1. **`disaster_severity`**: Impact of replacing disaster severity and threat levels with neutral baseline values.
2. **`unit_readiness`**: Impact of neutralizing unit availability, distance-to-incident, and travel readiness.
3. **`casualty_urgency`**: Impact of neutralizing pending casualties and evacuation urgency weights.
4. **`resource_budget`**: Impact of neutralizing remaining operational budget and capacity constraints.

## Properties
- **Action-Mask Safe**: Ablated evaluations never select masked/invalid actions.
- **Deterministic**: Identical inputs produce identical normalized attribution weights summing to `1.0` (when total impact > 0).
- **Endpoint**: Exposed via `POST /api/v1/explanations/attribution` (Python) and `POST /api/v1/ai/explanations/attribution` (Java proxy).
