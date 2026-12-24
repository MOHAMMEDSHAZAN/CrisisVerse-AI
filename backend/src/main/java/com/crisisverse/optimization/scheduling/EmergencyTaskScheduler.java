package com.crisisverse.optimization.scheduling;

import com.crisisverse.optimization.routing.BinaryMinHeap;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

/**
 * Educational rule-based emergency task scheduler using BinaryMinHeap with aging
 * to prevent starvation of lower-priority tasks.
 * Not a medically validated triage system.
 * Complexity: O(T log T) where T is the number of tasks.
 */
public final class EmergencyTaskScheduler {

    public record SchedulableTask(
            String taskId,
            String priority,
            int civilianDemand,
            double createdAtSec,
            double deadlineSec,
            double hazardSeverity,
            double estimatedTravelCost,
            String requiredVehicleType,
            double manualOverrideBoost) {}

    public record ScheduledTaskView(
            String taskId,
            double totalScore,
            double riskScore,
            double severityScore,
            double waitAdjustment,
            double travelPenalty,
            double manualOverrideBoost,
            String explanation) {}

    public record UnschedulableTaskView(String taskId, String reason) {}

    public record ScheduleResult(
            List<ScheduledTaskView> orderedTasks,
            List<UnschedulableTaskView> unschedulableTasks,
            long executionTimeNanos,
            String disclaimer) {}

    public ScheduleResult schedule(
            List<SchedulableTask> tasks,
            double currentSimTimeSec,
            Set<String> availableVehicleTypes) {
        long startNs = System.nanoTime();
        if (tasks == null) {
            throw new IllegalArgumentException("Tasks list must not be null.");
        }

        List<UnschedulableTaskView> unschedulable = new ArrayList<>();
        Comparator<ScheduledTaskView> heapComparator = Comparator
                .<ScheduledTaskView>comparingDouble(ScheduledTaskView::totalScore)
                .reversed()
                .thenComparing(ScheduledTaskView::taskId);
        BinaryMinHeap<ScheduledTaskView> heap = new BinaryMinHeap<>(heapComparator);

        for (SchedulableTask t : tasks) {
            if (t.requiredVehicleType() != null
                    && !t.requiredVehicleType().isBlank()
                    && availableVehicleTypes != null
                    && !availableVehicleTypes.isEmpty()
                    && !availableVehicleTypes.contains(t.requiredVehicleType())) {
                unschedulable.add(new UnschedulableTaskView(
                        t.taskId(),
                        "No available unit matching required vehicle type: " + t.requiredVehicleType()));
                continue;
            }

            double riskScore = (t.civilianDemand() * 1.5 + t.hazardSeverity() * 50.0) * 2.0;
            double severityWeight = switch (t.priority() == null ? "MEDIUM" : t.priority().toUpperCase()) {
                case "CRITICAL" -> 40.0;
                case "HIGH" -> 28.0;
                case "MEDIUM" -> 16.0;
                case "LOW" -> 8.0;
                default -> throw new IllegalArgumentException("Invalid task priority: " + t.priority());
            };
            double severityScore = severityWeight * 1.5;
            double waitSec = Math.max(0.0, currentSimTimeSec - t.createdAtSec());
            double waitAdjustment = Math.min(60.0, waitSec) * 0.6;
            double deadlineUrgency = (t.deadlineSec() > 0 && t.deadlineSec() - currentSimTimeSec < 60.0) ? 15.0 : 0.0;
            double travelPenalty = Math.max(0.0, t.estimatedTravelCost()) * 0.15;
            double total = riskScore + severityScore + waitAdjustment + deadlineUrgency
                    - travelPenalty + t.manualOverrideBoost();

            String explanation = String.format(
                    "Risk=%.1f + Severity=%.1f + WaitAging=%.1f + Deadline=%.1f - Travel=%.1f + Override=%.1f",
                    riskScore, severityScore, waitAdjustment, deadlineUrgency, travelPenalty, t.manualOverrideBoost());
            heap.insert(new ScheduledTaskView(
                    t.taskId(),
                    Math.round(total * 100.0) / 100.0,
                    riskScore,
                    severityScore,
                    waitAdjustment,
                    travelPenalty,
                    t.manualOverrideBoost(),
                    explanation));
        }

        List<ScheduledTaskView> ordered = new ArrayList<>(heap.size());
        while (!heap.isEmpty()) {
            ordered.add(heap.extractMin());
        }

        return new ScheduleResult(
                List.copyOf(ordered),
                List.copyOf(unschedulable),
                System.nanoTime() - startNs,
                "Educational rule-based scheduling model; not a medically validated triage system.");
    }
}
