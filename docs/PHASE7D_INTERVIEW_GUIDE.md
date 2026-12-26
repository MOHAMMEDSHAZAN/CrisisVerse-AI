# CrisisVerse AI — Phase 7D Interview Guide

- **Sim-to-Game Compatibility:** Why 12-node MDP policies (`Discrete(79)`) cannot be blindly dropped into a 36-node 3D city, and how `ModelCompatibilityManifest` + a dedicated Training Arena enforce contract boundaries.
- **MLOps Artifact Security:** Why untrusted pickle/zip checkpoints are rejected via allowlists and SHA-256 checksums before `MaskablePPO.load()`.
- **Fair AI Evaluation:** Isolating Human and AI simulation states, turn-based timing, and marking mixed-policy fallback matches honestly.
- **Distributed Resilience:** Circuit breaker (`CLOSED`/`OPEN`/`HALF_OPEN`) + bounded HTTP timeouts + explicit `NEURAL_MODEL_UNAVAILABLE` fallback without breaking offline guest play.
