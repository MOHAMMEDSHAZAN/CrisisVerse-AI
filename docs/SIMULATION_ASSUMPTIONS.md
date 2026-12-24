# CrisisVerse AI — Simulation Assumptions & Limitations

1. **Educational Abstraction:** The 6×6 road grid (`600m × 600m`) and Bengaluru-inspired sector are fictional educational abstractions, not geographically exact GIS representations.
2. **Simplified Hazard Physics:** Flood spread, seismic attenuation, and fire spread use deterministic step equations rather than Navier-Stokes hydrodynamics, finite-element structural mechanics, or CFD wildfire models.
3. **Rule-Based Triage & Advisory:** Task priority scoring and tactical advisor recommendations are deterministic rule-based heuristics, not medically validated triage protocols or trained ML models.
4. **1-to-1 Assignment Scope:** The Hungarian allocator optimizes single-step 1-to-1 unit-to-task assignments; multi-trip capacity constraints are handled dynamically by the simulation loop when partial rescues occur.
