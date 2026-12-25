import heapq
import math


def _edge_key(u: int, v: int) -> tuple[int, int]:
    return (u, v) if u <= v else (v, u)


def shortest_path_distance(
    num_nodes: int,
    edges: list[tuple[int, int, float]],
    blocked_edges: set[tuple[int, int]],
    start: int,
    goal: int,
) -> tuple[bool, float, int]:
    """Deterministic Dijkstra shortest path over the synthetic road graph.

    Returns (reachable, distance, travel_steps).
    """
    if start == goal:
        return True, 0.0, 0

    adj: list[list[tuple[int, float]]] = [[] for _ in range(num_nodes)]
    for u, v, w in edges:
        if _edge_key(u, v) in blocked_edges:
            continue
        adj[u].append((v, w))
        adj[v].append((u, w))

    dist = [math.inf] * num_nodes
    dist[start] = 0.0
    pq: list[tuple[float, int]] = [(0.0, start)]

    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        if u == goal:
            steps = max(1, int(math.ceil(d / 12.0)))
            return True, float(d), steps
        for v, w in adj[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                heapq.heappush(pq, (nd, v))

    return False, math.inf, 0


def compute_road_connectivity(
    num_nodes: int,
    edges: list[tuple[int, int, float]],
    blocked_edges: set[tuple[int, int]],
) -> float:
    """Return normalized fraction of unblocked edges (0.0 .. 1.0)."""
    if not edges:
        return 0.0
    unblocked = sum(1 for u, v, _ in edges if _edge_key(u, v) not in blocked_edges)
    return float(unblocked / len(edges))
