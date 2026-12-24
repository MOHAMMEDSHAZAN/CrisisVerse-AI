# CrisisVerse AI — Temporal Simulation & Event Sourcing

## Architecture
Phase 4 introduces an event-sourced, deterministic temporal core in `simulation-engine/src/temporal/`:

```mermaid
flowchart LR
    Actor["Human Player or Autonomous Agent"] -->|"SimulationCommand"| Engine["LocalSimulationEngine.executeCommand()"]
    Engine -->|"Validated Command Log"| Log["commandLog[]"]
    Engine -->|"Periodic / Manual Snapshot"| CP["CheckpointManager"]
    CP -->|"PRNG State + Deep State + FNV-1a Checksum"| Snap["SimulationSnapshot"]
    Snap -->|"Restore & Step"| Replay["ReplayEngine / AlternateRealityEngine"]
```

## Determinism Guarantees
- **Mulberry32 PRNG State:** `SeededRandom.getState()` / `setState()` captures and restores exact PRNG state in every checkpoint.
- **No Uncontrolled Entropy:** Zero `Date.now()`, `Math.random()`, or frame-rate-dependent delta math inside simulation rules.
- **Canonical Checksums:** `computeSimulationChecksum()` computes an FNV-1a 32-bit hash over sorted simulation state fields (excluding UI-only selection state).
- **Measured Performance:** Snapshot creation: `1.579 ms` | Snapshot restoration: `8.314 ms` (measured in `phase4Systems.test.ts`).
