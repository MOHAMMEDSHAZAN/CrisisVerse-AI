package com.crisisverse.optimization.allocation;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * 0/1 Knapsack Dynamic Programming solver for indivisible emergency supply allocation,
 * paired with a greedy value-density baseline.
 * Complexity: O(n * W) time, O(n * W) space for exact reconstruction (bounded n <= 500, W <= 50,000).
 */
public final class KnapsackSupplyAllocator {
    private static final int MAX_ITEMS = 500;
    private static final int MAX_CAPACITY = 50_000;

    public record SupplyPackage(String id, String name, int weight, int utilityValue) {
        public SupplyPackage {
            if (id == null || id.isBlank()) {
                throw new IllegalArgumentException("Supply package id must not be blank.");
            }
            if (weight <= 0) {
                throw new IllegalArgumentException("Supply package weight must be > 0.");
            }
            if (utilityValue < 0) {
                throw new IllegalArgumentException("Supply package utilityValue must be >= 0.");
            }
        }
    }

    public record SupplyAllocationResult(
            String strategy,
            List<SupplyPackage> selectedPackages,
            int totalCapacityUsed,
            int remainingCapacity,
            int totalUtilityValue,
            long executionTimeNanos) {}

    public SupplyAllocationResult solveOptimal(List<SupplyPackage> packages, int capacity) {
        long startNs = System.nanoTime();
        validateInput(packages, capacity);

        if (packages.isEmpty() || capacity == 0) {
            return new SupplyAllocationResult(
                    "DP_KNAPSACK", List.of(), 0, capacity, 0, System.nanoTime() - startNs);
        }

        int n = packages.size();
        int[][] dp = new int[n + 1][capacity + 1];

        for (int i = 1; i <= n; i++) {
            SupplyPackage item = packages.get(i - 1);
            int w = item.weight();
            int v = item.utilityValue();
            for (int c = 0; c <= capacity; c++) {
                dp[i][c] = dp[i - 1][c];
                if (w <= c) {
                    int candidate = dp[i - 1][c - w] + v;
                    if (candidate > dp[i][c]) {
                        dp[i][c] = candidate;
                    }
                }
            }
        }

        List<SupplyPackage> selected = new ArrayList<>();
        int rem = capacity;
        int used = 0;
        for (int i = n; i >= 1; i--) {
            if (dp[i][rem] != dp[i - 1][rem]) {
                SupplyPackage item = packages.get(i - 1);
                selected.add(item);
                rem -= item.weight();
                used += item.weight();
            }
        }
        Collections.reverse(selected);

        return new SupplyAllocationResult(
                "DP_KNAPSACK",
                List.copyOf(selected),
                used,
                capacity - used,
                dp[n][capacity],
                System.nanoTime() - startNs);
    }

    public SupplyAllocationResult solveGreedy(List<SupplyPackage> packages, int capacity) {
        long startNs = System.nanoTime();
        validateInput(packages, capacity);

        if (packages.isEmpty() || capacity == 0) {
            return new SupplyAllocationResult(
                    "GREEDY", List.of(), 0, capacity, 0, System.nanoTime() - startNs);
        }

        List<SupplyPackage> sorted = new ArrayList<>(packages);
        sorted.sort(Comparator.<SupplyPackage>comparingDouble(p -> (double) p.utilityValue() / p.weight())
                .reversed()
                .thenComparing(SupplyPackage::id));

        List<SupplyPackage> selected = new ArrayList<>();
        int used = 0;
        int utility = 0;
        for (SupplyPackage item : sorted) {
            if (used + item.weight() <= capacity) {
                selected.add(item);
                used += item.weight();
                utility += item.utilityValue();
            }
        }

        return new SupplyAllocationResult(
                "GREEDY",
                List.copyOf(selected),
                used,
                capacity - used,
                utility,
                System.nanoTime() - startNs);
    }

    private void validateInput(List<SupplyPackage> packages, int capacity) {
        if (packages == null) {
            throw new IllegalArgumentException("Packages list must not be null.");
        }
        if (packages.size() > MAX_ITEMS) {
            throw new IllegalArgumentException("Package count exceeds safety limit of " + MAX_ITEMS);
        }
        if (capacity < 0 || capacity > MAX_CAPACITY) {
            throw new IllegalArgumentException("Capacity must be in [0, " + MAX_CAPACITY + "]");
        }
    }
}
