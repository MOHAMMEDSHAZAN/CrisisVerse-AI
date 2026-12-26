# Phase 8 Benchmarks & Test Summary

## Dataset & Geometry Metrics
- **Dataset:** `bengaluru-indiranagar-v1` (`blr-graph-v1`)
- **Nodes:** `42` | **Road Segments:** `71` | **Buildings:** `56` | **Facilities:** `5` | **Zones:** `3`
- **Bounding Box:** `77.618..77.655°E`, `12.968..12.990°N`

## Verification Suites
- **Python:** `fetch_bengaluru_osm.py --dry-run` (`DRY_RUN_OK`), `ruff check`, `pytest -q`.
- **Java:** `BengaluruGeospatialTests` verifying `/api/v1/geospatial/**` endpoints, Dijkstra/A*/Bi-A* routing, stale graph `409 Conflict`, Hungarian dispatch, and Dinic max-flow evacuation (`maxFlow=90`).
- **Frontend:** `phase8Bengaluru.test.ts` verifying ODbL dataset validation, WGS84↔Local3D round-trip (`< 0.0005°`), Dijkstra==A* cost equivalence, deterministic simulation, and counterfactual evaluation.
- **Browser E2E:** `tests/e2e/verify_phase8.mjs` verifying Main Menu → Bengaluru 3D Digital Twin → vehicle dispatch, simulation stepping, live routing benchmark, Explainable AI panel, and zero `pageerror`s.
