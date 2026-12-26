# CrisisVerse AI — Vehicle Garage & Mobile HUD Design

- **Vehicle Garage (`frontend/src/components/modals/VehicleGarageModal.tsx`):** Interactive fleet preview with yaw rotation, zoom controls, and real simulation attributes (`speedKmh`, `capacity`, `fuelRangeKm`, `specialty`) for Ambulance, Fire Engine, Police Patrol, Search & Rescue, and Mobile Logistics Carrier.
- **Mobile HUD & Performance (`frontend/src/components/hud/TacticalHud.tsx`):** Landscape-oriented tactical layout with collapsible sidebars, `GFX: LOW|MEDIUM|HIGH · FPS` live telemetry switcher, and `30/60 FPS` target settings.
- **Lobby Architecture (`MainMenu.tsx` + `AiLabHubModal.tsx`):** Clean `PLAY | CAMPAIGN | MULTIPLAYER | GARAGE | ACHIEVEMENTS | AI LAB | SETTINGS` navigation separating core gameplay from optional engineering/research labs.
