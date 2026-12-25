# CrisisVerse AI — Observation Space Specification (`v1.0.0`)

`CrisisVerseEnv.observation_space` is a bounded `gymnasium.spaces.Dict` with fixed dimensions and `np.nan_to_num` sanitization (zero `NaN`/`Inf` values, no future/hidden simulator state exposed):

| Key | Shape | Dtype | Range | Contents |
| :--- | :--- | :--- | :--- | :--- |
| `disaster` | `(8,)` | `float32` | `[0, 1]` | Disaster type ID, mean severity, sim time, flood/fire intensity, infra damage, active hazards, remaining time |
| `population` | `(5,)` | `float32` | `[0, 1]` | Waiting, rescued, evacuated, casualties (normalized by `total_population`), avg task priority |
| `vehicles` | `(6, 9)` | `float32` | `[0, 1]` | Type, node, status, capacity, onboard, assigned flag, remaining travel, fuel, supplies |
| `vehicle_mask` | `(6,)` | `int8` | `{0, 1}` | `1` for active vehicle slots, `0` for padding |
| `tasks` | `(8, 6)` | `float32` | `[0, 1]` | Node, people remaining, priority, wait steps, assigned flag, completed flag |
| `task_mask` | `(8,)` | `int8` | `{0, 1}` | `1` for active task slots, `0` for padding |
| `hazards` | `(6, 4)` | `float32` | `[0, 1]` | Node, intensity, active flag, suppressed ticks |
| `hazard_mask` | `(6,)` | `int8` | `{0, 1}` | `1` for active hazard slots, `0` for padding |
| `infrastructure` | `(5,)` | `float32` | `[0, 1]` | Road connectivity, closures, hospital/shelter capacity ratios, operational facilities ratio |
| `operational` | `(7,)` | `float32` | `[0, 1]` | Medical kits, water, gear, fuel reserves, budget, active/completed task ratios |
