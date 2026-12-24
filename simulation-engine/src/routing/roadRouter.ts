import type { RoadEdge, RoadGraph, RoadNode } from "../types/city";
import type { Coordinates3D } from "../types/domain";
import { BinaryMinHeap } from "./priorityQueue";

export interface RouteResult {
  reachable: boolean;
  nodeIds: string[];
  edgeIds: string[];
  waypoints: Coordinates3D[];
  totalDistance: number;
}

export type GraphAlgorithm = "DIJKSTRA" | "ASTAR" | "BFS" | "DFS";

export interface InstrumentedSearchResult {
  algorithm: GraphAlgorithm;
  reachable: boolean;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  visitedOrder: string[];
  frontierSnapshots: string[][];
  pathCost: number;
  nodesExplored: number;
  executionTimeMs: number;
}

export interface GraphValidationResult {
  valid: boolean;
  errors: string[];
  nodeCount: number;
  edgeCount: number;
}

function edgeWeight(edge: RoadEdge): number {
  const floodPenalty = edge.floodDepth > 0.1 ? 1 + edge.floodDepth * 2 : 1;
  const congestion = edge.congestionFactor ?? 1.0;
  return edge.length * floodPenalty * congestion;
}

function heuristic(a: RoadNode, b: RoadNode): number {
  // Admissible Euclidean heuristic: edge weight >= edge.length >= straight-line distance
  return Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
}

/**
 * Validates structural integrity of a RoadGraph.
 */
export function validateRoadGraph(graph: RoadGraph): GraphValidationResult {
  const errors: string[] = [];
  const nodeIds = new Set(Object.keys(graph.nodes));

  for (const [edgeId, edge] of Object.entries(graph.edges)) {
    if (!nodeIds.has(edge.fromNodeId)) {
      errors.push(
        `Edge ${edgeId} references missing fromNodeId ${edge.fromNodeId}`,
      );
    }
    if (!nodeIds.has(edge.toNodeId)) {
      errors.push(
        `Edge ${edgeId} references missing toNodeId ${edge.toNodeId}`,
      );
    }
    if (edge.length < 0) {
      errors.push(`Edge ${edgeId} has negative length ${edge.length}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    nodeCount: nodeIds.size,
    edgeCount: Object.keys(graph.edges).length,
  };
}

/**
 * Finds the nearest road node to a 3D world position.
 * Complexity: O(V)
 */
export function findNearestRoadNode(
  graph: RoadGraph,
  position: Coordinates3D,
  preferUnflooded = true,
): RoadNode | null {
  let best: RoadNode | null = null;
  let bestDist = Infinity;

  for (const node of Object.values(graph.nodes)) {
    if (preferUnflooded && node.flooded) continue;
    const d = Math.hypot(
      node.position.x - position.x,
      node.position.z - position.z,
    );
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }

  if (!best && preferUnflooded) {
    return findNearestRoadNode(graph, position, false);
  }
  return best;
}

/**
 * Weighted shortest-path using Dijkstra's algorithm with BinaryMinHeap.
 * Time Complexity: O((V + E) log V) | Space Complexity: O(V)
 */
export function findShortestPath(
  graph: RoadGraph,
  startNodeId: string,
  endNodeId: string,
): RouteResult {
  if (!graph.nodes[startNodeId] || !graph.nodes[endNodeId]) {
    return {
      reachable: false,
      nodeIds: [],
      edgeIds: [],
      waypoints: [],
      totalDistance: 0,
    };
  }
  if (startNodeId === endNodeId) {
    return {
      reachable: true,
      nodeIds: [startNodeId],
      edgeIds: [],
      waypoints: [{ ...graph.nodes[startNodeId].position }],
      totalDistance: 0,
    };
  }

  const dist: Record<string, number> = { [startNodeId]: 0 };
  const prevNode: Record<string, string | null> = {};
  const prevEdge: Record<string, string | null> = {};
  const visited = new Set<string>();
  const pq = new BinaryMinHeap<string>();
  pq.push(0, startNodeId);

  while (!pq.isEmpty()) {
    const popped = pq.pop()!;
    const currentId = popped.value;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    if (currentId === endNodeId) break;

    for (const edgeId of graph.adjacency[currentId] ?? []) {
      const edge = graph.edges[edgeId];
      if (!edge || edge.blocked) continue;

      const neighborId =
        edge.fromNodeId === currentId ? edge.toNodeId : edge.fromNodeId;
      if (visited.has(neighborId)) continue;

      const alt = dist[currentId] + edgeWeight(edge);
      if (alt < (dist[neighborId] ?? Infinity)) {
        dist[neighborId] = alt;
        prevNode[neighborId] = currentId;
        prevEdge[neighborId] = edgeId;
        pq.push(alt, neighborId);
      }
    }
  }

  if (dist[endNodeId] === undefined) {
    return {
      reachable: false,
      nodeIds: [],
      edgeIds: [],
      waypoints: [],
      totalDistance: 0,
    };
  }

  return reconstructPath(
    graph,
    startNodeId,
    endNodeId,
    prevNode,
    prevEdge,
    dist[endNodeId],
  );
}

/**
 * Weighted shortest-path using A* Search with admissible Euclidean heuristic.
 * Time Complexity: O((V + E) log V) | Space Complexity: O(V)
 */
export function findAStarPath(
  graph: RoadGraph,
  startNodeId: string,
  endNodeId: string,
): RouteResult {
  const startNode = graph.nodes[startNodeId];
  const endNode = graph.nodes[endNodeId];
  if (!startNode || !endNode) {
    return {
      reachable: false,
      nodeIds: [],
      edgeIds: [],
      waypoints: [],
      totalDistance: 0,
    };
  }
  if (startNodeId === endNodeId) {
    return {
      reachable: true,
      nodeIds: [startNodeId],
      edgeIds: [],
      waypoints: [{ ...startNode.position }],
      totalDistance: 0,
    };
  }

  const gScore: Record<string, number> = { [startNodeId]: 0 };
  const prevNode: Record<string, string | null> = {};
  const prevEdge: Record<string, string | null> = {};
  const closed = new Set<string>();
  const pq = new BinaryMinHeap<string>();
  pq.push(heuristic(startNode, endNode), startNodeId);

  while (!pq.isEmpty()) {
    const currentId = pq.pop()!.value;
    if (closed.has(currentId)) continue;
    if (currentId === endNodeId) {
      return reconstructPath(
        graph,
        startNodeId,
        endNodeId,
        prevNode,
        prevEdge,
        gScore[endNodeId],
      );
    }
    closed.add(currentId);

    for (const edgeId of graph.adjacency[currentId] ?? []) {
      const edge = graph.edges[edgeId];
      if (!edge || edge.blocked) continue;
      const neighborId =
        edge.fromNodeId === currentId ? edge.toNodeId : edge.fromNodeId;
      if (closed.has(neighborId)) continue;

      const tentativeG = gScore[currentId] + edgeWeight(edge);
      if (tentativeG < (gScore[neighborId] ?? Infinity)) {
        gScore[neighborId] = tentativeG;
        prevNode[neighborId] = currentId;
        prevEdge[neighborId] = edgeId;
        const f = tentativeG + heuristic(graph.nodes[neighborId], endNode);
        pq.push(f, neighborId);
      }
    }
  }

  return {
    reachable: false,
    nodeIds: [],
    edgeIds: [],
    waypoints: [],
    totalDistance: 0,
  };
}

/**
 * Breadth-First Search to find all reachable road nodes from startNodeId.
 * Time Complexity: O(V + E) | Space Complexity: O(V)
 */
export function findReachableRegionBFS(
  graph: RoadGraph,
  startNodeId: string,
): string[] {
  if (!graph.nodes[startNodeId]) return [];
  const visited = new Set<string>([startNodeId]);
  const queue: string[] = [startNodeId];
  const order: string[] = [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    order.push(curr);
    for (const edgeId of graph.adjacency[curr] ?? []) {
      const edge = graph.edges[edgeId];
      if (!edge || edge.blocked) continue;
      const neighborId =
        edge.fromNodeId === curr ? edge.toNodeId : edge.fromNodeId;
      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        queue.push(neighborId);
      }
    }
  }
  return order;
}

/**
 * Depth-First Search to identify connected components and isolated neighborhoods.
 * Time Complexity: O(V + E) | Space Complexity: O(V)
 */
export function findConnectedComponentsDFS(graph: RoadGraph): string[][] {
  const visited = new Set<string>();
  const components: string[][] = [];

  for (const nodeId of Object.keys(graph.nodes)) {
    if (visited.has(nodeId)) continue;
    const comp: string[] = [];
    const stack: string[] = [nodeId];
    visited.add(nodeId);

    while (stack.length > 0) {
      const curr = stack.pop()!;
      comp.push(curr);
      for (const edgeId of graph.adjacency[curr] ?? []) {
        const edge = graph.edges[edgeId];
        if (!edge || edge.blocked) continue;
        const neighborId =
          edge.fromNodeId === curr ? edge.toNodeId : edge.fromNodeId;
        if (!visited.has(neighborId)) {
          visited.add(neighborId);
          stack.push(neighborId);
        }
      }
    }
    components.push(comp);
  }
  return components;
}

/**
 * Instrumented search runner for the Algorithm Visualization Laboratory.
 * Records actual visited order, frontier snapshots, path cost, and execution time.
 */
export function runInstrumentedSearch(
  graph: RoadGraph,
  startNodeId: string,
  endNodeId: string,
  algorithm: GraphAlgorithm,
): InstrumentedSearchResult {
  const t0 = performance.now();
  const visitedOrder: string[] = [];
  const frontierSnapshots: string[][] = [];

  if (!graph.nodes[startNodeId] || !graph.nodes[endNodeId]) {
    return {
      algorithm,
      reachable: false,
      pathNodeIds: [],
      pathEdgeIds: [],
      visitedOrder: [],
      frontierSnapshots: [],
      pathCost: 0,
      nodesExplored: 0,
      executionTimeMs: Number((performance.now() - t0).toFixed(4)),
    };
  }

  const prevNode: Record<string, string | null> = {};
  const prevEdge: Record<string, string | null> = {};
  const dist: Record<string, number> = { [startNodeId]: 0 };
  let reachable = false;

  if (algorithm === "BFS" || algorithm === "DFS") {
    const visited = new Set<string>([startNodeId]);
    const container: string[] = [startNodeId];

    while (container.length > 0) {
      frontierSnapshots.push([...container]);
      const curr = algorithm === "BFS" ? container.shift()! : container.pop()!;
      visitedOrder.push(curr);

      if (curr === endNodeId) {
        reachable = true;
        break;
      }

      for (const edgeId of graph.adjacency[curr] ?? []) {
        const edge = graph.edges[edgeId];
        if (!edge || edge.blocked) continue;
        const neighbor =
          edge.fromNodeId === curr ? edge.toNodeId : edge.fromNodeId;
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          dist[neighbor] = (dist[curr] ?? 0) + edgeWeight(edge);
          prevNode[neighbor] = curr;
          prevEdge[neighbor] = edgeId;
          container.push(neighbor);
        }
      }
    }
  } else {
    const closed = new Set<string>();
    const pq = new BinaryMinHeap<string>();
    const frontierSet = new Set<string>([startNodeId]);
    const endNode = graph.nodes[endNodeId];
    const startH =
      algorithm === "ASTAR" ? heuristic(graph.nodes[startNodeId], endNode) : 0;
    pq.push(startH, startNodeId);

    while (!pq.isEmpty()) {
      frontierSnapshots.push(Array.from(frontierSet));
      const curr = pq.pop()!.value;
      frontierSet.delete(curr);
      if (closed.has(curr)) continue;
      closed.add(curr);
      visitedOrder.push(curr);

      if (curr === endNodeId) {
        reachable = true;
        break;
      }

      for (const edgeId of graph.adjacency[curr] ?? []) {
        const edge = graph.edges[edgeId];
        if (!edge || edge.blocked) continue;
        const neighbor =
          edge.fromNodeId === curr ? edge.toNodeId : edge.fromNodeId;
        if (closed.has(neighbor)) continue;

        const alt = dist[curr] + edgeWeight(edge);
        if (alt < (dist[neighbor] ?? Infinity)) {
          dist[neighbor] = alt;
          prevNode[neighbor] = curr;
          prevEdge[neighbor] = edgeId;
          const h =
            algorithm === "ASTAR"
              ? heuristic(graph.nodes[neighbor], endNode)
              : 0;
          pq.push(alt + h, neighbor);
          frontierSet.add(neighbor);
        }
      }
    }
  }

  const route = reachable
    ? reconstructPath(
        graph,
        startNodeId,
        endNodeId,
        prevNode,
        prevEdge,
        dist[endNodeId] ?? 0,
      )
    : {
        reachable: false,
        nodeIds: [],
        edgeIds: [],
        waypoints: [],
        totalDistance: 0,
      };

  return {
    algorithm,
    reachable: route.reachable,
    pathNodeIds: route.nodeIds,
    pathEdgeIds: route.edgeIds,
    visitedOrder,
    frontierSnapshots,
    pathCost: route.totalDistance,
    nodesExplored: visitedOrder.length,
    executionTimeMs: Number((performance.now() - t0).toFixed(4)),
  };
}

function reconstructPath(
  graph: RoadGraph,
  _startNodeId: string,
  endNodeId: string,
  prevNode: Record<string, string | null>,
  prevEdge: Record<string, string | null>,
  totalDistance: number,
): RouteResult {
  const nodeIds: string[] = [];
  const edgeIds: string[] = [];
  let cursor: string | null = endNodeId;

  while (cursor) {
    nodeIds.unshift(cursor);
    const eId = prevEdge[cursor];
    if (eId) edgeIds.unshift(eId);
    cursor = prevNode[cursor] ?? null;
  }

  return {
    reachable: true,
    nodeIds,
    edgeIds,
    waypoints: nodeIds.map((id) => ({ ...graph.nodes[id].position })),
    totalDistance: Number(totalDistance.toFixed(2)),
  };
}
