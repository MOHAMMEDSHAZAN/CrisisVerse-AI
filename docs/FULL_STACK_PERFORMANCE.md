# CrisisVerse AI — Full-Stack Performance & Bundle Report

## Frontend Production Build (`npm run build`, Vite 8.4.6)
- **Build Time:** `3.79 s`
- **Code-Split Lazy Chunks:**
  - `PlayerDashboardModal`: `10.61 kB` (gzip `3.09 kB`)
  - `CloudSavesModal`: `13.31 kB` (gzip `4.07 kB`)
  - `AlgorithmLabModal`: `13.95 kB` (gzip `4.43 kB`)
  - `CloudReplayLibraryModal`: `5.81 kB` (gzip `2.21 kB`)
  - `CloudTimelineLibraryModal`: `3.40 kB` (gzip `1.54 kB`)
  - `DigitalTwinCanvas`: `14.45 kB` (gzip `4.40 kB`)
  - Main app bundle (`index`): `382.49 kB` (gzip `110.41 kB`)
  - 3D vendor (`r3f-drei`): `975.19 kB` (gzip `258.64 kB`)

## Local End-to-End Test Timings (`vitest run`)
- **7 test files, 39/39 tests passed in `12.37 s`**
- `phase5fIntegration.test.ts` (7 tests): `704 ms`
