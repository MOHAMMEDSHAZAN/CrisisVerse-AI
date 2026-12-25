# CrisisVerse AI — Dynamic Action Masking

`CrisisVerseEnv.action_masks()` returns a `bool` `np.ndarray` of shape `(79,)` recomputed after every state transition (`compute_action_mask`):

- **Masked `DISPATCH_TASK`:** Non-`IDLE`/non-`EN_ROUTE` vehicles, low fuel (`<= 0.05`), full onboard capacity, completed/failed tasks, duplicate assignments, or unreachable destinations due to blocked road edges.
- **Masked `EVACUATE_TO_FACILITY`:** Vehicles with `onboard_count == 0`, inoperable or full facilities (`effective_capacity <= 0`), or unreachable facilities.
- **Masked `ALLOCATE_SUPPLIES`:** Vehicles carrying max supplies (`>= 3`) or insufficient `ResourcePool` (`medical_kits < 1`, `water_units < 2`, `budget_remaining < 4.0`).
- **Legal Fallback:** `WAIT` (index `78`) is always `True` in every nonterminal state.
- **Invalid Action Policy:** If an unmasked caller passes an invalid/masked action to `step()`, simulation state is NOT mutated by the illegal command, `invalid_action_count` increments, and `-2.5` `invalid_action_penalty` is applied.
