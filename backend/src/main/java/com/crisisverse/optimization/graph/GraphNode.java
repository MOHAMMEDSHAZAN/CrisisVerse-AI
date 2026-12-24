package com.crisisverse.optimization.graph;

/**
 * Immutable road graph node with 2D planar coordinates.
 */
public record GraphNode(String id, double x, double y, boolean flooded) {
    public GraphNode {
        if (id == null || id.isBlank()) {
            throw new IllegalArgumentException("Node id must not be blank.");
        }
        if (!Double.isFinite(x) || !Double.isFinite(y)) {
            throw new IllegalArgumentException("Node coordinates must be finite for node: " + id);
        }
    }
}
