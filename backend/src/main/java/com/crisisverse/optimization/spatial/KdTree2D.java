package com.crisisverse.optimization.spatial;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.PriorityQueue;

/**
 * Two-dimensional K-D Tree for planar spatial nearest-neighbor, k-nearest, and radius queries.
 * Note: Computes planar Euclidean distance (not geodesic lat/lon and not road-network travel time).
 * Build Complexity: O(N log N). Query Complexity: O(log N) average, O(N) worst-case.
 */
public final class KdTree2D {

    public record SpatialFacility(String id, String type, double x, double y, boolean operational) {
        public SpatialFacility {
            if (id == null || id.isBlank()) {
                throw new IllegalArgumentException("Facility id must not be blank.");
            }
            if (!Double.isFinite(x) || !Double.isFinite(y)) {
                throw new IllegalArgumentException("Facility coordinates must be finite.");
            }
        }
    }

    public record SpatialMatch(SpatialFacility facility, double euclideanDistance) {}

    private static final class Node {
        final SpatialFacility facility;
        final int axis;
        Node left;
        Node right;

        Node(SpatialFacility facility, int axis) {
            this.facility = facility;
            this.axis = axis;
        }
    }

    private final Node root;
    private final List<SpatialFacility> allFacilities;

    public KdTree2D(List<SpatialFacility> facilities) {
        if (facilities == null) {
            throw new IllegalArgumentException("Facilities list must not be null.");
        }
        this.allFacilities = List.copyOf(facilities);
        this.root = build(new ArrayList<>(facilities), 0);
    }

    private Node build(List<SpatialFacility> points, int depth) {
        if (points.isEmpty()) {
            return null;
        }
        int axis = depth % 2;
        points.sort(axis == 0
                ? Comparator.comparingDouble((SpatialFacility f) -> f.x()).thenComparing(SpatialFacility::id)
                : Comparator.comparingDouble((SpatialFacility f) -> f.y()).thenComparing(SpatialFacility::id));
        int mid = points.size() / 2;
        Node node = new Node(points.get(mid), axis);
        node.left = build(new ArrayList<>(points.subList(0, mid)), depth + 1);
        node.right = build(new ArrayList<>(points.subList(mid + 1, points.size())), depth + 1);
        return node;
    }

    public List<SpatialMatch> kNearest(
            double qx, double qy, int k, String requiredType, boolean operationalOnly) {
        if (k <= 0 || root == null) {
            return List.of();
        }
        // Max-heap by distance so we can prune branches farther than current k-th best
        PriorityQueue<SpatialMatch> maxHeap = new PriorityQueue<>(
                Comparator.comparingDouble(SpatialMatch::euclideanDistance).reversed());
        searchKNearest(root, qx, qy, k, requiredType, operationalOnly, maxHeap);
        List<SpatialMatch> result = new ArrayList<>(maxHeap);
        result.sort(Comparator.comparingDouble(SpatialMatch::euclideanDistance)
                .thenComparing(m -> m.facility().id()));
        return List.copyOf(result);
    }

    public List<SpatialMatch> radiusSearch(
            double qx, double qy, double radius, String requiredType, boolean operationalOnly) {
        if (radius < 0 || root == null) {
            return List.of();
        }
        List<SpatialMatch> matches = new ArrayList<>();
        searchRadius(root, qx, qy, radius, requiredType, operationalOnly, matches);
        matches.sort(Comparator.comparingDouble(SpatialMatch::euclideanDistance)
                .thenComparing(m -> m.facility().id()));
        return List.copyOf(matches);
    }

    public List<SpatialMatch> bruteForceKNearest(
            double qx, double qy, int k, String requiredType, boolean operationalOnly) {
        if (k <= 0) {
            return List.of();
        }
        return allFacilities.stream()
                .filter(f -> matchesFilter(f, requiredType, operationalOnly))
                .map(f -> new SpatialMatch(f, Math.hypot(f.x() - qx, f.y() - qy)))
                .sorted(Comparator.comparingDouble(SpatialMatch::euclideanDistance)
                        .thenComparing(m -> m.facility().id()))
                .limit(k)
                .toList();
    }

    private void searchKNearest(
            Node node,
            double qx,
            double qy,
            int k,
            String requiredType,
            boolean operationalOnly,
            PriorityQueue<SpatialMatch> maxHeap) {
        if (node == null) {
            return;
        }
        if (matchesFilter(node.facility, requiredType, operationalOnly)) {
            double d = Math.hypot(node.facility.x() - qx, node.facility.y() - qy);
            if (maxHeap.size() < k) {
                maxHeap.add(new SpatialMatch(node.facility, d));
            } else if (d < maxHeap.peek().euclideanDistance()) {
                maxHeap.poll();
                maxHeap.add(new SpatialMatch(node.facility, d));
            }
        }

        double diff = node.axis == 0 ? (qx - node.facility.x()) : (qy - node.facility.y());
        Node near = diff <= 0 ? node.left : node.right;
        Node far = diff <= 0 ? node.right : node.left;

        searchKNearest(near, qx, qy, k, requiredType, operationalOnly, maxHeap);
        double worstBest = maxHeap.size() < k ? Double.POSITIVE_INFINITY : maxHeap.peek().euclideanDistance();
        if (Math.abs(diff) <= worstBest) {
            searchKNearest(far, qx, qy, k, requiredType, operationalOnly, maxHeap);
        }
    }

    private void searchRadius(
            Node node,
            double qx,
            double qy,
            double radius,
            String requiredType,
            boolean operationalOnly,
            List<SpatialMatch> out) {
        if (node == null) {
            return;
        }
        if (matchesFilter(node.facility, requiredType, operationalOnly)) {
            double d = Math.hypot(node.facility.x() - qx, node.facility.y() - qy);
            if (d <= radius + 1e-9) {
                out.add(new SpatialMatch(node.facility, d));
            }
        }
        double diff = node.axis == 0 ? (qx - node.facility.x()) : (qy - node.facility.y());
        Node near = diff <= 0 ? node.left : node.right;
        Node far = diff <= 0 ? node.right : node.left;
        searchRadius(near, qx, qy, radius, requiredType, operationalOnly, out);
        if (Math.abs(diff) <= radius + 1e-9) {
            searchRadius(far, qx, qy, radius, requiredType, operationalOnly, out);
        }
    }

    private boolean matchesFilter(SpatialFacility f, String requiredType, boolean operationalOnly) {
        if (operationalOnly && !f.operational()) {
            return false;
        }
        if (requiredType != null && !requiredType.isBlank() && !requiredType.equalsIgnoreCase(f.type())) {
            return false;
        }
        return true;
    }
}
