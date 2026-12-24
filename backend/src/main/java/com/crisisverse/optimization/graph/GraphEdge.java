package com.crisisverse.optimization.graph;

import java.util.Collections;
import java.util.Set;

/**
 * Immutable weighted road edge supporting closures, congestion, flood severity,
 * structural damage, capacity, and vehicle restrictions.
 */
public record GraphEdge(
        String id,
        String fromNodeId,
        String toNodeId,
        double distance,
        double travelTime,
        double capacity,
        double congestionMultiplier,
        double floodSeverity,
        double structuralDamage,
        boolean closed,
        Set<String> allowedVehicles) {

    public GraphEdge {
        if (id == null || id.isBlank()) {
            throw new IllegalArgumentException("Edge id must not be blank.");
        }
        if (fromNodeId == null || fromNodeId.isBlank() || toNodeId == null || toNodeId.isBlank()) {
            throw new IllegalArgumentException("Edge endpoints must not be blank for edge: " + id);
        }
        if (!Double.isFinite(distance) || distance < 0.0) {
            throw new IllegalArgumentException("Edge distance must be finite and >= 0 for edge: " + id);
        }
        if (!Double.isFinite(travelTime) || travelTime < 0.0) {
            throw new IllegalArgumentException("Edge travelTime must be finite and >= 0 for edge: " + id);
        }
        if (!Double.isFinite(capacity) || capacity < 0.0) {
            throw new IllegalArgumentException("Edge capacity must be finite and >= 0 for edge: " + id);
        }
        if (!Double.isFinite(congestionMultiplier) || congestionMultiplier <= 0.0) {
            throw new IllegalArgumentException("Congestion multiplier must be finite and > 0 for edge: " + id);
        }
        if (!Double.isFinite(floodSeverity) || floodSeverity < 0.0 || floodSeverity > 1.0) {
            throw new IllegalArgumentException("Flood severity must be in [0, 1] for edge: " + id);
        }
        if (!Double.isFinite(structuralDamage) || structuralDamage < 0.0 || structuralDamage > 1.0) {
            throw new IllegalArgumentException("Structural damage must be in [0, 1] for edge: " + id);
        }
        allowedVehicles = allowedVehicles == null ? Set.of() : Collections.unmodifiableSet(Set.copyOf(allowedVehicles));
    }

    public boolean isTraversable(String vehicleType) {
        if (closed) {
            return false;
        }
        if (vehicleType == null || vehicleType.isBlank() || allowedVehicles.isEmpty()) {
            return true;
        }
        return allowedVehicles.contains(vehicleType);
    }

    /**
     * Computes hazard- and congestion-adjusted travel cost.
     * Matches roadRouter.ts formula when structuralDamage == 0 and congestionMultiplier >= 1.
     */
    public double effectiveCost() {
        double floodPenalty = floodSeverity > 0.1 ? 1.0 + floodSeverity * 2.0 : 1.0;
        double damagePenalty = 1.0 + structuralDamage * 0.5;
        return distance * floodPenalty * damagePenalty * congestionMultiplier;
    }
}
