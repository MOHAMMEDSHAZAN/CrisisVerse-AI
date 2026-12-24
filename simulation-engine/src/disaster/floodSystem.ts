import type { CityLayout } from "../types/city";
import type { HazardZone, SimulationEvent } from "../types/domain";

const ROAD_CLOSURE_DEPTH_M = 0.45;
const BRIDGE_CLOSURE_DEPTH_M = 1.15;

export interface FloodUpdateResult {
  hazards: HazardZone[];
  city: CityLayout;
  newlyBlockedEdgeIds: string[];
  events: SimulationEvent[];
}

/**
 * Advances simplified educational flood progression over the city road graph and buildings.
 * Updates flood radius/intensity, computes road flood depth, and blocks impassable roads.
 */
export function updateFloodSystem(
  hazards: HazardZone[],
  city: CityLayout,
  dt: number,
  floodIntensityMultiplier: number,
  elapsedSeconds: number,
  eventSeqStart: number,
): FloodUpdateResult {
  let seq = eventSeqStart;
  const events: SimulationEvent[] = [];
  const newlyBlockedEdgeIds: string[] = [];

  const nextHazards = hazards.map((h) => {
    if (h.type !== "FLOOD") return h;
    const nextRadius = Math.min(
      520,
      h.radiusMeters + h.spreadRate * dt * 0.35 * floodIntensityMultiplier,
    );
    const nextIntensity = Math.min(
      1,
      h.intensity + 0.004 * dt * floodIntensityMultiplier,
    );
    const severity =
      nextIntensity > 0.85
        ? "CRITICAL"
        : nextIntensity > 0.65
          ? "HIGH"
          : nextIntensity > 0.4
            ? "MODERATE"
            : "LOW";
    return {
      ...h,
      radiusMeters: Number(nextRadius.toFixed(2)),
      intensity: Number(nextIntensity.toFixed(3)),
      severity,
    } as HazardZone;
  });

  // Compute world-space flood influence on road nodes
  const nextNodes = { ...city.roadGraph.nodes };
  for (const [id, node] of Object.entries(city.roadGraph.nodes)) {
    let flooded = false;
    for (const h of nextHazards) {
      const worldRadius = h.radiusMeters / 30;
      const dist = Math.hypot(
        node.position.x - h.center.x,
        node.position.z - h.center.z,
      );
      if (dist <= worldRadius * 0.78 && h.intensity >= 0.55) {
        flooded = true;
        break;
      }
    }
    if (flooded !== node.flooded) {
      nextNodes[id] = { ...node, flooded };
    }
  }

  // Compute flood depth and road closures on edges
  const nextEdges = { ...city.roadGraph.edges };
  for (const [id, edge] of Object.entries(city.roadGraph.edges)) {
    const from = nextNodes[edge.fromNodeId];
    const to = nextNodes[edge.toNodeId];
    const midX = (from.position.x + to.position.x) / 2;
    const midZ = (from.position.z + to.position.z) / 2;

    let maxDepth = 0;
    for (const h of nextHazards) {
      const worldRadius = h.radiusMeters / 30;
      const dist = Math.hypot(midX - h.center.x, midZ - h.center.z);
      if (dist < worldRadius) {
        const ratio = 1 - dist / worldRadius;
        const depth = ratio * h.intensity * 1.1;
        if (depth > maxDepth) maxDepth = depth;
      }
    }

    const threshold = edge.isBridge
      ? BRIDGE_CLOSURE_DEPTH_M
      : ROAD_CLOSURE_DEPTH_M;
    const shouldBlock = maxDepth >= threshold;

    if (shouldBlock && !edge.blocked) {
      newlyBlockedEdgeIds.push(id);
      events.push({
        id: `evt-${seq++}`,
        timestampSec: Number(elapsedSeconds.toFixed(1)),
        level: "WARNING",
        message: `Road ${edge.fromNodeId} ↔ ${edge.toNodeId} closed due to rising floodwaters (${maxDepth.toFixed(2)}m).`,
      });
    }

    nextEdges[id] = {
      ...edge,
      floodDepth: Number(maxDepth.toFixed(2)),
      blocked: shouldBlock,
    };
  }

  // Update building flooded status
  const nextBuildings = city.buildings.map((b) => {
    let flooded = b.flooded;
    for (const h of nextHazards) {
      const worldRadius = h.radiusMeters / 30;
      const dist = Math.hypot(
        b.position.x - h.center.x,
        b.position.z - h.center.z,
      );
      if (dist <= worldRadius * 0.85 && h.intensity > 0.5) {
        flooded = true;
        break;
      }
    }
    return flooded === b.flooded ? b : { ...b, flooded };
  });

  return {
    hazards: nextHazards,
    city: {
      ...city,
      buildings: nextBuildings,
      roadGraph: {
        ...city.roadGraph,
        nodes: nextNodes,
        edges: nextEdges,
      },
    },
    newlyBlockedEdgeIds,
    events,
  };
}
