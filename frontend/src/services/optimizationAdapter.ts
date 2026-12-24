import {
  type GraphEdgeDto,
  type GraphNodeDto,
  type GraphPayloadDto,
  type RouteSearchResultDto,
  optimizationApiClient,
} from '@/api/optimizationApiClient';
import { type GameState, computeHungarianAllocation, findShortestPath } from '@sim/index';

export type ResultSource = 'JAVA BACKEND' | 'LOCAL TYPESCRIPT' | 'LOCAL HEURISTIC';

export interface AdaptedRouteOutcome {
  source: ResultSource;
  graphVersion: string;
  reachable: boolean;
  nodeIds: string[];
  edgeIds: string[];
  totalCost: number;
  exploredNodes: number;
  executionMs: number;
  latencyMs: number;
  explanation: string;
}

export function buildGraphVersion(state: GameState): string {
  const closedCount = state.city
    ? Object.values(state.city.roadGraph.edges).filter((e) => e.blocked).length
    : 0;
  return `tick-${state.tickCount}-closed-${closedCount}`;
}

export function adaptGameStateToGraphDto(state: GameState): GraphPayloadDto | null {
  if (!state.city) return null;
  const rg = state.city.roadGraph;
  const nodes: GraphNodeDto[] = Object.values(rg.nodes).map((n) => ({
    id: n.id,
    x: n.position.x,
    y: n.position.z,
    flooded: Boolean(n.flooded),
  }));
  const edges: GraphEdgeDto[] = Object.values(rg.edges).map((e) => ({
    id: e.id,
    fromNodeId: e.fromNodeId,
    toNodeId: e.toNodeId,
    distance: Math.max(0, e.length),
    travelTime: Math.max(0, e.length / 10),
    capacity: 20,
    congestionMultiplier: Math.max(0.5, e.congestionFactor ?? 1.0),
    floodSeverity: Math.min(1, Math.max(0, e.floodDepth ?? 0)),
    structuralDamage: 0,
    closed: Boolean(e.blocked),
    allowedVehicles: [],
  }));
  return {
    version: buildGraphVersion(state),
    directed: false,
    nodes,
    edges,
  };
}

export async function optimizeRouteWithFallback(opts: {
  state: GameState;
  sourceNodeId: string;
  targetNodeId: string;
  vehicleType?: string;
  preferJava: boolean;
  allowLocalFallback: boolean;
  signal?: AbortSignal;
}): Promise<AdaptedRouteOutcome> {
  const graphDto = adaptGameStateToGraphDto(opts.state);
  const version = buildGraphVersion(opts.state);
  const tStart = performance.now();

  if (opts.preferJava && graphDto) {
    try {
      const resp = await optimizationApiClient.route(
        {
          graph: graphDto,
          expectedGraphVersion: version,
          sourceNodeId: opts.sourceNodeId,
          targetNodeId: opts.targetNodeId,
          vehicleType: opts.vehicleType,
          algorithm: 'ASTAR',
        },
        opts.signal,
      );
      const r: RouteSearchResultDto = resp.result;
      return {
        source: 'JAVA BACKEND',
        graphVersion: resp.graphVersion ?? version,
        reachable: r.reachable,
        nodeIds: r.nodeIds,
        edgeIds: r.edgeIds,
        totalCost: r.totalCost,
        exploredNodes: r.exploredNodes,
        executionMs: Number((r.executionTimeNanos / 1_000_000).toFixed(3)),
        latencyMs: Math.round(performance.now() - tStart),
        explanation: r.reason,
      };
    } catch (err) {
      if (!opts.allowLocalFallback) {
        throw err;
      }
    }
  }

  // Offline / Guest Mode fallback using local TypeScript roadRouter.ts
  const localT0 = performance.now();
  const route = opts.state.city
    ? findShortestPath(opts.state.city.roadGraph, opts.sourceNodeId, opts.targetNodeId)
    : { reachable: false, nodeIds: [], edgeIds: [], waypoints: [], totalDistance: 0 };
  const execMs = Number((performance.now() - localT0).toFixed(3));
  return {
    source: 'LOCAL TYPESCRIPT',
    graphVersion: version,
    reachable: route.reachable,
    nodeIds: route.nodeIds,
    edgeIds: route.edgeIds,
    totalCost: route.totalDistance,
    exploredNodes: route.nodeIds.length,
    executionMs: execMs,
    latencyMs: execMs,
    explanation: route.reachable
      ? 'Computed locally via TypeScript Dijkstra fallback.'
      : 'No reachable local route.',
  };
}

export async function optimizeAllocationWithFallback(opts: {
  state: GameState;
  preferJava: boolean;
  allowLocalFallback: boolean;
}): Promise<{
  source: ResultSource;
  assignments: Array<{ unitId: string; taskId: string; cost: number }>;
  totalCost: number;
  explanation: string;
}> {
  const localRec = computeHungarianAllocation(opts.state);
  if (!opts.preferJava || localRec.assignments.length === 0) {
    return {
      source: 'LOCAL TYPESCRIPT',
      assignments: localRec.assignments.map((a) => ({
        unitId: a.unitId,
        taskId: a.taskId,
        cost: a.cost,
      })),
      totalCost: localRec.totalCost,
      explanation: localRec.note,
    };
  }

  const idleUnits = opts.state.units.filter((u) => u.status === 'IDLE' && u.fuelPercent > 10);
  const pendingTasks = (opts.state.tasks ?? []).filter((t) => !t.completed && !t.assignedUnitId);
  if (idleUnits.length === 0 || pendingTasks.length === 0) {
    return {
      source: 'LOCAL TYPESCRIPT',
      assignments: [],
      totalCost: 0,
      explanation: 'No idle units or unassigned tasks.',
    };
  }

  try {
    const vehicleIds = idleUnits.map((u) => u.id);
    const taskIds = pendingTasks.map((t) => t.id);
    const costMatrix = idleUnits.map((u) =>
      pendingTasks.map((t) => {
        const dx = u.position.x - t.targetPosition.x;
        const dz = u.position.z - t.targetPosition.z;
        return Math.max(1, Math.round(Math.hypot(dx, dz)));
      }),
    );
    const resp = await optimizationApiClient.assign({
      vehicleIds,
      taskIds,
      costMatrix,
      includeGreedyComparison: true,
    });
    return {
      source: 'JAVA BACKEND',
      assignments: resp.result.hungarian.assignments.map((a) => ({
        unitId: a.vehicleId,
        taskId: a.taskId,
        cost: a.cost,
      })),
      totalCost: resp.result.hungarian.totalCost,
      explanation: `Java Hungarian O(n^3) saved ${resp.result.costSavings.toFixed(1)} cost vs Greedy.`,
    };
  } catch (err) {
    if (!opts.allowLocalFallback) throw err;
    return {
      source: 'LOCAL TYPESCRIPT',
      assignments: localRec.assignments.map((a) => ({
        unitId: a.unitId,
        taskId: a.taskId,
        cost: a.cost,
      })),
      totalCost: localRec.totalCost,
      explanation: `${localRec.note} (Java backend unavailable)`,
    };
  }
}
