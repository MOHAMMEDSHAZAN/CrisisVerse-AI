# Hybrid AI Decision Engine (`HybridRecommendationEngine`)

## Design Principles
`ai-engine/app/explainability/hybrid_engine.py` implements `HybridRecommendationEngine`, which arbitrates between the verified heuristic policy (`heuristic-urgency-dispatch-v1`) and any registered neural candidate.

## Safety & Fallback Guarantees
1. **Default Active Policy**: `heuristic-urgency-dispatch-v1` remains the default active policy until a neural model passes all acceptance criteria and is explicitly promoted.
2. **Domain Compatibility Guard**:
   - The 36-node Bengaluru city graph uses `ObservationStateV1` dispatch semantics.
   - Experimental neural policies trained on the 12-node `CrisisVerse-DisasterResponse-v0` MDP are **never** deployed to the 36-node city.
3. **Explicit Fallback Disclosure**:
   - When a neural candidate is unavailable, unverified, or fails an action-mask / domain check, the engine falls back to `heuristic-urgency-dispatch-v1` and sets `recommendationSource = "HEURISTIC_FALLBACK"` and `fallbackUsed = true`.
4. **Java Fallback Layer**:
   - If the Python FastAPI service is unreachable, `DecisionExplanationService.java` falls back to `AiEngineClientService` with `recommendationSource = "JAVA_HEURISTIC_FALLBACK"` and `fallbackUsed = true`.
