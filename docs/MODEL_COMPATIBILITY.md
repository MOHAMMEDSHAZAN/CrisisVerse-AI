# CrisisVerse AI — Model Compatibility Architecture

- **12-Node Training Arena vs 36-Node City:** Neural policies trained on `CrisisVerse-DisasterResponse-v0` (`12`-node MDP, `Discrete(79)`, `Dict` obs `v1.0.0`) are explicitly marked `compatibleWith12NodeArena=true`, `compatibleWith36NodeCity=false` in `GET /api/v1/models/{modelId}/compatibility` (`app/models/compatibility.py`).
- **Observation & Action Validation:** `validate_arena_observation()` verifies exact tensor shapes, dtypes, finiteness, and a non-empty `bool[79]` action mask before inference.
- **No Unverified Transfer:** 12-node policies are never silently deployed into the 36-node Bengaluru gameplay loop.
