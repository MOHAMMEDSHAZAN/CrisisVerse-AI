import type { CityLayout } from "../types/city";
import type { CausalEvent, FireCell } from "../types/disaster";

export interface FireUpdateResult {
  fires: FireCell[];
  city: CityLayout;
  newlyIgnitedBuildings: Array<{ buildingId: string; fireCell: FireCell }>;
  causalEvents: Omit<CausalEvent, "id">[];
}

/**
 * Simplified educational urban fire spread and suppression model.
 * Fires intensify over time and can spread to adjacent buildings within 10.5 world units.
 */
export function updateFireSystem(
  fires: FireCell[],
  city: CityLayout,
  dt: number,
  elapsedSeconds: number,
  fireIntensityMultiplier: number,
  parentEventId?: string,
): FireUpdateResult {
  const nextFires: FireCell[] = [];
  const newlyIgnitedBuildings: Array<{
    buildingId: string;
    fireCell: FireCell;
  }> = [];
  const causalEvents: Omit<CausalEvent, "id">[] = [];
  const burningBuildingIds = new Set(
    fires.filter((f) => !f.extinguished).map((f) => f.buildingId),
  );

  let nextBuildings = [...city.buildings];
  const nextEdges = { ...city.roadGraph.edges };

  for (const fire of fires) {
    if (fire.extinguished) {
      nextFires.push(fire);
      continue;
    }

    const nextIntensity = Math.min(
      1,
      Number(
        (fire.intensity + 0.014 * dt * fireIntensityMultiplier).toFixed(3),
      ),
    );
    const nextTimer = fire.spreadTimerSec + dt * fireIntensityMultiplier;
    let resetTimer = nextTimer;

    // Attempt spread to nearest unburned building
    if (nextIntensity >= 0.7 && nextTimer >= 18) {
      resetTimer = 0;
      let nearestIdx = -1;
      let nearestDist = 11.5;

      for (let i = 0; i < nextBuildings.length; i++) {
        const b = nextBuildings[i];
        if (b.category === "PARK" || burningBuildingIds.has(b.id) || b.flooded)
          continue;
        const d = Math.hypot(
          b.position.x - fire.position.x,
          b.position.z - fire.position.z,
        );
        if (d < nearestDist) {
          nearestDist = d;
          nearestIdx = i;
        }
      }

      if (nearestIdx !== -1) {
        const target = nextBuildings[nearestIdx];
        burningBuildingIds.add(target.id);
        const newCell: FireCell = {
          id: `fire-${target.id}`,
          buildingId: target.id,
          position: { ...target.position },
          roadNodeId: target.roadNodeId,
          intensity: 0.35,
          spreadTimerSec: 0,
          extinguished: false,
        };
        nextFires.push(newCell);
        newlyIgnitedBuildings.push({
          buildingId: target.id,
          fireCell: newCell,
        });
        nextBuildings[nearestIdx] = {
          ...target,
          onFire: true,
          damageState: "MINOR_DAMAGE",
        };

        causalEvents.push({
          timestampSec: elapsedSeconds,
          category: "FIRE_SPREAD",
          description: `Urban fire spread from ${fire.buildingId} to ${target.name}.`,
          entityIds: [fire.buildingId, target.id],
          parentEventIds: parentEventId ? [parentEventId] : [],
          stateChanges: [`${target.name} ignited (intensity 35%)`],
          severity: "CRITICAL",
          origin: "SIMULATION",
        });
      }
    }

    // Severe fire damages building & closes adjacent road due to heat/smoke
    if (nextIntensity >= 0.88) {
      nextBuildings = nextBuildings.map((b) =>
        b.id === fire.buildingId
          ? {
              ...b,
              onFire: true,
              damageState: nextIntensity >= 0.98 ? "DESTROYED" : "MAJOR_DAMAGE",
            }
          : b,
      );
      const incidentEdges = city.roadGraph.adjacency[fire.roadNodeId] ?? [];
      if (incidentEdges.length > 0) {
        const eId = incidentEdges[0];
        if (nextEdges[eId] && !nextEdges[eId].blocked) {
          nextEdges[eId] = { ...nextEdges[eId], blocked: true };
          causalEvents.push({
            timestampSec: elapsedSeconds,
            category: "ROAD_CLOSURE",
            description: `Heavy smoke and fire heat closed road ${eId}.`,
            entityIds: [eId, fire.buildingId],
            parentEventIds: parentEventId ? [parentEventId] : [],
            stateChanges: [`Edge ${eId} blocked=true`],
            severity: "WARNING",
            origin: "SIMULATION",
          });
        }
      }
    }

    nextFires.push({
      ...fire,
      intensity: nextIntensity,
      spreadTimerSec: Number(resetTimer.toFixed(1)),
    });
  }

  return {
    fires: nextFires,
    city: {
      ...city,
      buildings: nextBuildings,
      roadGraph: {
        ...city.roadGraph,
        edges: nextEdges,
      },
    },
    newlyIgnitedBuildings,
    causalEvents,
  };
}
