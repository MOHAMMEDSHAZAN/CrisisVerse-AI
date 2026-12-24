import type { CityLayout } from "../types/city";
import type { BuildingDamageState, CausalEvent } from "../types/disaster";
import type { Coordinates3D, HazardZone } from "../types/domain";
import type { SeededRandom } from "../utils/prng";

export interface EarthquakeShockResult {
  city: CityLayout;
  damagedBuildingIds: string[];
  blockedEdgeIds: string[];
  causalEvents: Omit<CausalEvent, "id">[];
}

/**
 * Simplified educational earthquake shock model.
 * Computes distance-attenuated damage states on buildings and debris-based road closures.
 * Not a scientifically validated seismic engineering model.
 */
export function applyEarthquakeShock(
  city: CityLayout,
  epicenter: Coordinates3D,
  severity: number,
  rng: SeededRandom,
  elapsedSeconds: number,
  parentEventId?: string,
): EarthquakeShockResult {
  const damagedBuildingIds: string[] = [];
  const blockedEdgeIds: string[] = [];
  const causalEvents: Omit<CausalEvent, "id">[] = [];

  const nextBuildings = city.buildings.map((b) => {
    if (b.category === "PARK") return b;
    const dist = Math.hypot(
      b.position.x - epicenter.x,
      b.position.z - epicenter.z,
    );
    const attenuation = Math.max(0, 1 - dist / 28);
    const vulnerability =
      b.category === "RESIDENTIAL" || b.category === "APARTMENT" ? 1.15 : 0.9;
    const impact =
      attenuation * severity * vulnerability + rng.range(-0.1, 0.15);

    let nextDamage: BuildingDamageState = b.damageState ?? "OPERATIONAL";
    if (impact > 0.85) nextDamage = "DESTROYED";
    else if (impact > 0.65) nextDamage = "INACCESSIBLE";
    else if (impact > 0.45) nextDamage = "MAJOR_DAMAGE";
    else if (impact > 0.25 && nextDamage === "OPERATIONAL")
      nextDamage = "MINOR_DAMAGE";

    if (nextDamage !== (b.damageState ?? "OPERATIONAL")) {
      damagedBuildingIds.push(b.id);
      return {
        ...b,
        damageState: nextDamage,
        powerOnline:
          nextDamage === "OPERATIONAL" || nextDamage === "MINOR_DAMAGE",
      };
    }
    return b;
  });

  if (damagedBuildingIds.length > 0) {
    causalEvents.push({
      timestampSec: elapsedSeconds,
      category: "BUILDING_DAMAGE",
      description: `Seismic wave damaged ${damagedBuildingIds.length} buildings near (${epicenter.x}, ${epicenter.z}).`,
      entityIds: damagedBuildingIds.slice(0, 6),
      parentEventIds: parentEventId ? [parentEventId] : [],
      stateChanges: [
        `${damagedBuildingIds.length} buildings transitioned to damaged states`,
      ],
      severity: "CRITICAL",
      origin: "SIMULATION",
    });
  }

  // Debris blocks roads adjacent to DESTROYED or INACCESSIBLE buildings
  const nextEdges = { ...city.roadGraph.edges };
  for (const b of nextBuildings) {
    if (b.damageState === "DESTROYED" || b.damageState === "INACCESSIBLE") {
      const incident = city.roadGraph.adjacency[b.roadNodeId] ?? [];
      if (incident.length > 0) {
        const edgeId = incident[0];
        const edge = nextEdges[edgeId];
        if (edge && !edge.blocked) {
          nextEdges[edgeId] = { ...edge, blocked: true };
          blockedEdgeIds.push(edgeId);
        }
      }
    }
  }

  if (blockedEdgeIds.length > 0) {
    causalEvents.push({
      timestampSec: elapsedSeconds,
      category: "ROAD_CLOSURE",
      description: `Structural debris blocked ${blockedEdgeIds.length} road segments.`,
      entityIds: blockedEdgeIds,
      parentEventIds: parentEventId ? [parentEventId] : [],
      stateChanges: blockedEdgeIds.map((id) => `Edge ${id} blocked=true`),
      severity: "WARNING",
      origin: "SIMULATION",
    });
  }

  return {
    city: {
      ...city,
      buildings: nextBuildings,
      roadGraph: {
        ...city.roadGraph,
        edges: nextEdges,
      },
    },
    damagedBuildingIds,
    blockedEdgeIds,
    causalEvents,
  };
}

export function updateEarthquakeHazard(
  hazards: HazardZone[],
  dt: number,
): HazardZone[] {
  return hazards.map((h) => {
    if (h.type !== "EARTHQUAKE") return h;
    const nextIntensity = Math.max(
      0.25,
      Number((h.intensity - 0.003 * dt).toFixed(3)),
    );
    return {
      ...h,
      intensity: nextIntensity,
    };
  });
}
