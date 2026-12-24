package com.crisisverse.optimization.assignment;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Optimal 1-to-1 minimum-cost assignment using the Hungarian (Kuhn-Munkres) algorithm
 * alongside a Greedy baseline for comparison.
 * Complexity: Hungarian O(n^3) where n = max(vehicles, tasks); Greedy O(V * T * log(V * T)).
 */
public final class HungarianAssigner {

    public record AssignmentPair(String vehicleId, String taskId, double cost) {}

    public record AssignmentResult(
            String strategy,
            List<AssignmentPair> assignments,
            double totalCost,
            List<String> unassignedVehicles,
            List<String> unassignedTasks,
            List<String> explanations,
            long executionTimeNanos) {}

    public AssignmentResult solveHungarian(
            List<String> vehicleIds, List<String> taskIds, double[][] costMatrix) {
        long startNs = System.nanoTime();
        validateMatrix(vehicleIds, taskIds, costMatrix);

        int numV = vehicleIds.size();
        int numT = taskIds.size();
        if (numV == 0 || numT == 0) {
            return new AssignmentResult(
                    "HUNGARIAN",
                    List.of(),
                    0.0,
                    List.copyOf(vehicleIds),
                    List.copyOf(taskIds),
                    List.of("No vehicles or tasks provided."),
                    System.nanoTime() - startNs);
        }

        double maxFinite = 0.0;
        for (int i = 0; i < numV; i++) {
            for (int j = 0; j < numT; j++) {
                double c = costMatrix[i][j];
                if (Double.isFinite(c) && c > maxFinite) {
                    maxFinite = c;
                }
            }
        }

        int n = Math.max(numV, numT);
        // Safe infeasible sentinel strictly larger than any sum of n valid assignments
        double infeasibleCost = Math.max(1_000_000.0, (maxFinite + 1.0) * (n + 1));
        if (!Double.isFinite(infeasibleCost)) {
            throw new IllegalArgumentException("Cost matrix values too large for safe sentinel calculation.");
        }

        double[][] a = new double[n + 1][n + 1];
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= n; j++) {
                if (i <= numV && j <= numT) {
                    double c = costMatrix[i - 1][j - 1];
                    a[i][j] = Double.isFinite(c) ? c : infeasibleCost;
                } else {
                    a[i][j] = infeasibleCost;
                }
            }
        }

        double[] u = new double[n + 1];
        double[] v = new double[n + 1];
        int[] p = new int[n + 1];
        int[] way = new int[n + 1];

        for (int i = 1; i <= n; i++) {
            p[0] = i;
            int j0 = 0;
            double[] minv = new double[n + 1];
            Arrays.fill(minv, Double.POSITIVE_INFINITY);
            boolean[] used = new boolean[n + 1];

            do {
                used[j0] = true;
                int i0 = p[j0];
                double delta = Double.POSITIVE_INFINITY;
                int j1 = 0;
                for (int j = 1; j <= n; j++) {
                    if (!used[j]) {
                        double cur = a[i0][j] - u[i0] - v[j];
                        if (cur < minv[j]) {
                            minv[j] = cur;
                            way[j] = j0;
                        }
                        if (minv[j] < delta) {
                            delta = minv[j];
                            j1 = j;
                        }
                    }
                }
                for (int j = 0; j <= n; j++) {
                    if (used[j]) {
                        u[p[j]] += delta;
                        v[j] -= delta;
                    } else {
                        minv[j] -= delta;
                    }
                }
                j0 = j1;
            } while (p[j0] != 0);

            do {
                int j1 = way[j0];
                p[j0] = p[j1];
                j0 = j1;
            } while (j0 != 0);
        }

        int[] matchTaskForVehicle = new int[numV];
        Arrays.fill(matchTaskForVehicle, -1);
        for (int j = 1; j <= n; j++) {
            if (p[j] >= 1 && p[j] <= numV && j <= numT) {
                matchTaskForVehicle[p[j] - 1] = j - 1;
            }
        }

        List<AssignmentPair> pairs = new ArrayList<>();
        Set<Integer> assignedVehicles = new HashSet<>();
        Set<Integer> assignedTasks = new HashSet<>();
        List<String> explanations = new ArrayList<>();
        double totalCost = 0.0;

        for (int i = 0; i < numV; i++) {
            int t = matchTaskForVehicle[i];
            if (t >= 0 && Double.isFinite(costMatrix[i][t])) {
                double cost = costMatrix[i][t];
                pairs.add(new AssignmentPair(vehicleIds.get(i), taskIds.get(t), cost));
                assignedVehicles.add(i);
                assignedTasks.add(t);
                totalCost += cost;
            }
        }

        List<String> unassignedVehicles = new ArrayList<>();
        for (int i = 0; i < numV; i++) {
            if (!assignedVehicles.contains(i)) {
                unassignedVehicles.add(vehicleIds.get(i));
            }
        }
        List<String> unassignedTasks = new ArrayList<>();
        for (int j = 0; j < numT; j++) {
            if (!assignedTasks.contains(j)) {
                unassignedTasks.add(taskIds.get(j));
                explanations.add("Task " + taskIds.get(j) + " left unassigned (no feasible available vehicle).");
            }
        }

        return new AssignmentResult(
                "HUNGARIAN",
                List.copyOf(pairs),
                totalCost,
                List.copyOf(unassignedVehicles),
                List.copyOf(unassignedTasks),
                List.copyOf(explanations),
                System.nanoTime() - startNs);
    }

    public AssignmentResult solveGreedy(
            List<String> vehicleIds, List<String> taskIds, double[][] costMatrix) {
        long startNs = System.nanoTime();
        validateMatrix(vehicleIds, taskIds, costMatrix);

        int numV = vehicleIds.size();
        int numT = taskIds.size();
        record Candidate(int v, int t, double cost) {}

        List<Candidate> candidates = new ArrayList<>();
        for (int i = 0; i < numV; i++) {
            for (int j = 0; j < numT; j++) {
                double c = costMatrix[i][j];
                if (Double.isFinite(c)) {
                    candidates.add(new Candidate(i, j, c));
                }
            }
        }
        candidates.sort(Comparator.comparingDouble(Candidate::cost)
                .thenComparingInt(Candidate::v)
                .thenComparingInt(Candidate::t));

        boolean[] usedV = new boolean[numV];
        boolean[] usedT = new boolean[numT];
        List<AssignmentPair> pairs = new ArrayList<>();
        double totalCost = 0.0;

        for (Candidate c : candidates) {
            if (usedV[c.v()] || usedT[c.t()]) {
                continue;
            }
            usedV[c.v()] = true;
            usedT[c.t()] = true;
            pairs.add(new AssignmentPair(vehicleIds.get(c.v()), taskIds.get(c.t()), c.cost()));
            totalCost += c.cost();
        }

        List<String> unassignedVehicles = new ArrayList<>();
        for (int i = 0; i < numV; i++) {
            if (!usedV[i]) unassignedVehicles.add(vehicleIds.get(i));
        }
        List<String> unassignedTasks = new ArrayList<>();
        for (int j = 0; j < numT; j++) {
            if (!usedT[j]) unassignedTasks.add(taskIds.get(j));
        }

        return new AssignmentResult(
                "GREEDY",
                List.copyOf(pairs),
                totalCost,
                List.copyOf(unassignedVehicles),
                List.copyOf(unassignedTasks),
                List.of("Greedy baseline selects lowest individual cost pairs iteratively."),
                System.nanoTime() - startNs);
    }

    private void validateMatrix(List<String> vehicleIds, List<String> taskIds, double[][] costMatrix) {
        if (vehicleIds == null || taskIds == null || costMatrix == null) {
            throw new IllegalArgumentException("Vehicle IDs, task IDs, and cost matrix must not be null.");
        }
        if (costMatrix.length != vehicleIds.size()) {
            throw new IllegalArgumentException("Cost matrix row count must match vehicleIds size.");
        }
        for (int i = 0; i < costMatrix.length; i++) {
            if (costMatrix[i] == null || costMatrix[i].length != taskIds.size()) {
                throw new IllegalArgumentException("Cost matrix column count must match taskIds size at row " + i);
            }
            for (int j = 0; j < costMatrix[i].length; j++) {
                double c = costMatrix[i][j];
                if (Double.isNaN(c) || c < 0.0) {
                    throw new IllegalArgumentException("Cost matrix entries must be non-negative (or +Infinity for infeasible).");
                }
            }
        }
    }
}
