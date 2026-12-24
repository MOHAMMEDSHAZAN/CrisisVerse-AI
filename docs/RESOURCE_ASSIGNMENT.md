# CrisisVerse AI — Resource Assignment & Task Scheduling

## Hungarian Algorithm (`HungarianAssigner`)
- **Complexity:** `O(n^3)` time, `O(n^2)` space where `n = max(vehicles, tasks)`.
- Supports rectangular matrices, unavailable vehicles, incompatible pairs (`+Infinity`), and dynamic safe sentinel `infeasibleCost = max(1e6, (maxFinite + 1) * (n + 1))`.
- Paired with `solveGreedy(...)` (`O(V * T * log(V * T))`) for empirical cost comparison.

## Emergency Task Scheduling (`EmergencyTaskScheduler`)
- **Complexity:** `O(T log T)` via `BinaryMinHeap`.
- Formula: `Risk + Severity + WaitAging + DeadlineUrgency - TravelPenalty + ManualOverrideBoost`.
- Wait-time aging (`min(60, waitSec) * 0.6`) prevents indefinite starvation of lower-priority tasks.
- Explicitly an educational scheduling model, not a medically validated triage system.
