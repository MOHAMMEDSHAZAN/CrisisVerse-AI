package com.crisisverse.optimization.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class OptimizationProperties {
    private final int maxGraphNodes;
    private final int maxGraphEdges;
    private final int maxAssignmentDimension;
    private final int maxFlowNodes;
    private final int maxKnapsackItems;
    private final int maxKnapsackCapacity;
    private final int maxSpatialPoints;
    private final int maxTasks;
    private final int maxConcurrentRequests;
    private final int rateLimitPerMinute;

    public OptimizationProperties(
            @Value("${crisisverse.optimization.max-graph-nodes:12000}") int maxGraphNodes,
            @Value("${crisisverse.optimization.max-graph-edges:50000}") int maxGraphEdges,
            @Value("${crisisverse.optimization.max-assignment-dimension:100}") int maxAssignmentDimension,
            @Value("${crisisverse.optimization.max-flow-nodes:5000}") int maxFlowNodes,
            @Value("${crisisverse.optimization.max-knapsack-items:500}") int maxKnapsackItems,
            @Value("${crisisverse.optimization.max-knapsack-capacity:50000}") int maxKnapsackCapacity,
            @Value("${crisisverse.optimization.max-spatial-points:10000}") int maxSpatialPoints,
            @Value("${crisisverse.optimization.max-tasks:1000}") int maxTasks,
            @Value("${crisisverse.optimization.max-concurrent-requests:16}") int maxConcurrentRequests,
            @Value("${crisisverse.optimization.rate-limit-per-minute:120}") int rateLimitPerMinute) {
        this.maxGraphNodes = maxGraphNodes;
        this.maxGraphEdges = maxGraphEdges;
        this.maxAssignmentDimension = maxAssignmentDimension;
        this.maxFlowNodes = maxFlowNodes;
        this.maxKnapsackItems = maxKnapsackItems;
        this.maxKnapsackCapacity = maxKnapsackCapacity;
        this.maxSpatialPoints = maxSpatialPoints;
        this.maxTasks = maxTasks;
        this.maxConcurrentRequests = maxConcurrentRequests;
        this.rateLimitPerMinute = rateLimitPerMinute;
    }

    public int getMaxGraphNodes() { return maxGraphNodes; }
    public int getMaxGraphEdges() { return maxGraphEdges; }
    public int getMaxAssignmentDimension() { return maxAssignmentDimension; }
    public int getMaxFlowNodes() { return maxFlowNodes; }
    public int getMaxKnapsackItems() { return maxKnapsackItems; }
    public int getMaxKnapsackCapacity() { return maxKnapsackCapacity; }
    public int getMaxSpatialPoints() { return maxSpatialPoints; }
    public int getMaxTasks() { return maxTasks; }
    public int getMaxConcurrentRequests() { return maxConcurrentRequests; }
    public int getRateLimitPerMinute() { return rateLimitPerMinute; }
}
