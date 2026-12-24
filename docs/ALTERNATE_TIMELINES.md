# CrisisVerse AI — Alternate Reality Engine

## Counterfactual Branching
`alternateRealityEngine.ts` allows players to branch from any recorded `SimulationSnapshot`, inject an alternative `SimulationCommand` (e.g., dispatching a different vehicle or prioritizing a different task), and simulate forward in an isolated `LocalSimulationEngine` instance using deterministic Hungarian continuation.

## Isolation & Assumptions
- The original timeline is never overwritten or mutated.
- Both timelines start from identical checkpoint state and PRNG seed.
- Counterfactual runs are bounded to 160 steps (`0.5s`/step) to keep browser execution responsive.
- Outcomes reflect simplified educational simulation rules, not proven real-world causal guarantees.
