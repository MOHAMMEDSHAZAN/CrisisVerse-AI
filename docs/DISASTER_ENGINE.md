# CrisisVerse AI — Modular Multi-Disaster Engine

## Overview
Phase 3 refactors disaster simulation into independent, deterministic modules in `simulation-engine/src/disaster/`:

1. **Flood System (`floodSystem.ts`):** Expands flood zones, computes edge `floodDepth`, closes roads when `floodDepth >= 0.45m` (or `>= 1.15m` for bridges), and marks inundated buildings.
2. **Earthquake System (`earthquakeSystem.ts`):** Applies distance-attenuated seismic damage (`OPERATIONAL` → `MINOR_DAMAGE` → `MAJOR_DAMAGE` → `INACCESSIBLE` → `DESTROYED`), triggers debris road closures, and supports a deterministic aftershock at `t >= 45s`.
3. **Urban Fire System (`fireSystem.ts`):** Advances fire intensity, spreads to adjacent unburned buildings within `11.5` world units when intensity `>= 0.70` and spread timer `>= 18s`, closes smoke/heat-affected roads, and requires on-site `FIRE_TRUCK` suppression.
4. **Infrastructure Dependency System (`infrastructureSystem.ts`):** Models North and South Power Substations supplying Hospitals, Shelters, Emergency Stations, Traffic Signals, and Comm Towers. Substation outages degrade hospital capacity (`55%`) and increase road congestion (`1.55x`).

> **Disclaimer:** All disaster mechanics are simplified educational simulation models, not scientifically validated real-world hazard or structural engineering predictions.
