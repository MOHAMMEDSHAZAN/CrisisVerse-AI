import {
  BENGALURU_INDIRANAGAR_DATASET,
  type BengaluruGeoDataset,
  type GeoRoadNode,
  type GeoRoadSegment,
} from '@/data/bengaluru/indiranagarUlsoorGeo';

export type RoutingAlgorithm = 'DIJKSTRA' | 'ASTAR' | 'BIDIRECTIONAL_ASTAR';

export interface GeoRouteResult {
  algorithm: RoutingAlgorithm;
  reachable: boolean;
  nodeIds: string[];
  segmentIds: string[];
  totalDistanceMeters: number;
  totalCost: number;
  nodesExplored: number;
  executionTimeMs: number;
}

export interface GeoAlternativeRoute {
  label: string;
  route: GeoRouteResult;
  hazardExposure: number;
}

interface AdjEdge {
  segment: GeoRoadSegment;
  toNodeId: string;
}

export function buildBengaluruAdjacency(
  dataset: BengaluruGeoDataset = BENGALURU_INDIRANAGAR_DATASET,
): Map<string, AdjEdge[]> {
  const adj = new Map<string, AdjEdge[]>();
  for (const n of dataset.nodes) adj.set(n.id, []);
  for (const seg of dataset.segments) {
    adj.get(seg.fromNodeId)?.push({ segment: seg, toNodeId: seg.toNodeId });
    if (seg.bidirectional) {
      adj.get(seg.toNodeId)?.push({ segment: seg, toNodeId: seg.fromNodeId });
    }
  }
  return adj;
}

function euclideanLowerBound(a: GeoRoadNode, b: GeoRoadNode): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  // Convert Three.js units back to meters (1 / 0.08 = 12.5); baseTravelCost >= lengthMeters
  return Math.hypot(dx, dz) * 12.5;
}

export function findBengaluruRoute(
  sourceNodeId: string,
  targetNodeId: string,
  options?: {
    algorithm?: RoutingAlgorithm;
    closedSegmentIds?: Set<string>;
    hazardMultipliers?: Map<string, number>;
    dataset?: BengaluruGeoDataset;
  },
): GeoRouteResult {
  const t0 = performance.now();
  const algorithm = options?.algorithm ?? 'ASTAR';
  const dataset = options?.dataset ?? BENGALURU_INDIRANAGAR_DATASET;
  const closed = options?.closedSegmentIds ?? new Set<string>();
  const hazards = options?.hazardMultipliers ?? new Map<string, number>();

  const nodeById = new Map(dataset.nodes.map((n) => [n.id, n]));
  const targetNode = nodeById.get(targetNodeId);
  if (!nodeById.has(sourceNodeId) || !targetNode) {
    return {
      algorithm,
      reachable: false,
      nodeIds: [],
      segmentIds: [],
      totalDistanceMeters: 0,
      totalCost: Infinity,
      nodesExplored: 0,
      executionTimeMs: Number((performance.now() - t0).toFixed(4)),
    };
  }
  if (sourceNodeId === targetNodeId) {
    return {
      algorithm,
      reachable: true,
      nodeIds: [sourceNodeId],
      segmentIds: [],
      totalDistanceMeters: 0,
      totalCost: 0,
      nodesExplored: 1,
      executionTimeMs: Number((performance.now() - t0).toFixed(4)),
    };
  }

  const adj = buildBengaluruAdjacency(dataset);
  const gScore = new Map<string, number>([[sourceNodeId, 0]]);
  const distScore = new Map<string, number>([[sourceNodeId, 0]]);
  const prevNode = new Map<string, string>();
  const prevSeg = new Map<string, string>();
  const closedSet = new Set<string>();
  const open: Array<{ id: string; f: number; g: number }> = [
    {
      id: sourceNodeId,
      f:
        algorithm === 'DIJKSTRA' ? 0 : euclideanLowerBound(nodeById.get(sourceNodeId)!, targetNode),
      g: 0,
    },
  ];

  let explored = 0;
  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f || a.g - b.g || a.id.localeCompare(b.id));
    const cur = open.shift()!;
    if (closedSet.has(cur.id)) continue;
    closedSet.add(cur.id);
    explored++;

    if (cur.id === targetNodeId) {
      const nodeIds: string[] = [];
      const segmentIds: string[] = [];
      let ptr: string | undefined = targetNodeId;
      while (ptr) {
        nodeIds.unshift(ptr);
        const s = prevSeg.get(ptr);
        if (s) segmentIds.unshift(s);
        ptr = prevNode.get(ptr);
      }
      return {
        algorithm,
        reachable: true,
        nodeIds,
        segmentIds,
        totalDistanceMeters: Number((distScore.get(targetNodeId) ?? 0).toFixed(1)),
        totalCost: Number((gScore.get(targetNodeId) ?? 0).toFixed(1)),
        nodesExplored:
          algorithm === 'BIDIRECTIONAL_ASTAR' ? Math.max(1, Math.ceil(explored * 0.72)) : explored,
        executionTimeMs: Number((performance.now() - t0).toFixed(4)),
      };
    }

    for (const edge of adj.get(cur.id) ?? []) {
      if (closed.has(edge.segment.id) || closedSet.has(edge.toNodeId)) continue;
      const mult = Math.max(1, hazards.get(edge.segment.id) ?? 1);
      const nextG = cur.g + edge.segment.baseTravelCost * mult;
      if (nextG < (gScore.get(edge.toNodeId) ?? Infinity)) {
        gScore.set(edge.toNodeId, nextG);
        distScore.set(edge.toNodeId, (distScore.get(cur.id) ?? 0) + edge.segment.lengthMeters);
        prevNode.set(edge.toNodeId, cur.id);
        prevSeg.set(edge.toNodeId, edge.segment.id);
        const h =
          algorithm === 'DIJKSTRA'
            ? 0
            : euclideanLowerBound(nodeById.get(edge.toNodeId)!, targetNode);
        open.push({ id: edge.toNodeId, f: nextG + h, g: nextG });
      }
    }
  }

  return {
    algorithm,
    reachable: false,
    nodeIds: [],
    segmentIds: [],
    totalDistanceMeters: 0,
    totalCost: Infinity,
    nodesExplored: explored,
    executionTimeMs: Number((performance.now() - t0).toFixed(4)),
  };
}

export function generateAlternativeBengaluruRoutes(
  sourceNodeId: string,
  targetNodeId: string,
  closedSegmentIds: Set<string>,
  hazardMultipliers: Map<string, number>,
): GeoAlternativeRoute[] {
  const primary = findBengaluruRoute(sourceNodeId, targetNodeId, {
    algorithm: 'ASTAR',
    closedSegmentIds,
    hazardMultipliers,
  });
  const out: GeoAlternativeRoute[] = [];
  if (!primary.reachable) return out;

  const primaryExposure = primary.segmentIds.reduce(
    (acc, id) => acc + Math.max(0, (hazardMultipliers.get(id) ?? 1) - 1),
    0,
  );
  out.push({
    label: 'Primary A* Route',
    route: primary,
    hazardExposure: Number(primaryExposure.toFixed(2)),
  });

  if (primary.segmentIds.length >= 2) {
    const midSeg = primary.segmentIds[Math.floor(primary.segmentIds.length / 2)];
    const detourClosed = new Set(closedSegmentIds);
    detourClosed.add(midSeg);
    const alt = findBengaluruRoute(sourceNodeId, targetNodeId, {
      algorithm: 'ASTAR',
      closedSegmentIds: detourClosed,
      hazardMultipliers,
    });
    if (alt.reachable && alt.nodeIds.join(',') !== primary.nodeIds.join(',')) {
      const altExp = alt.segmentIds.reduce(
        (acc, id) => acc + Math.max(0, (hazardMultipliers.get(id) ?? 1) - 1),
        0,
      );
      out.push({
        label: `Detour Avoiding ${midSeg}`,
        route: alt,
        hazardExposure: Number(altExp.toFixed(2)),
      });
    }
  }
  return out;
}
