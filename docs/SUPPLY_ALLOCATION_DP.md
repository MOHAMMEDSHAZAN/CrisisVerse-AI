# CrisisVerse AI — Supply Allocation (`KnapsackSupplyAllocator`)

- **Algorithm:** 0/1 Knapsack Dynamic Programming (`O(n * W)` time and space for exact package reconstruction).
- **Bounds:** `MAX_ITEMS = 500`, `MAX_CAPACITY = 50,000` to prevent excessive CPU or heap allocation.
- **Baseline:** Includes `solveGreedy(...)` (value-to-weight density) for direct comparison.
