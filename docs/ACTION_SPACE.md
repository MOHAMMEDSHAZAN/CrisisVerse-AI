# CrisisVerse AI — Action Space & Codec (`Discrete(79)`)

`CrisisVerseEnv.action_space` is `gymnasium.spaces.Discrete(79)` with deterministic round-trip mapping in `app/environments/action_codec.py`:

| Action Index Range | Count | Command Type | Mapping Formula |
| :--- | :---: | :--- | :--- |
| `0 .. 47` | `48` | `DISPATCH_TASK` | `vehicle_idx * 8 + task_idx` (`v in 0..5, t in 0..7`) |
| `48 .. 71` | `24` | `EVACUATE_TO_FACILITY` | `48 + vehicle_idx * 4 + facility_idx` (`v in 0..5, f in 0..3`) |
| `72 .. 77` | `6` | `ALLOCATE_SUPPLIES` | `72 + vehicle_idx` (`v in 0..5`) |
| `78` | `1` | `WAIT` | Global no-op / advance simulation tick |

- **Total Size:** `79` discrete actions.
- **Vehicle Types:** `DISPATCH_TASK` automatically dispatches `AMBULANCE`, `FIRE_ENGINE`, `RESCUE_VEHICLE`, or `POLICE_VEHICLE` according to the slot's assigned type.
