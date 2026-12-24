import type { CityLayout } from "../types/city";
import type {
  CausalEvent,
  InfrastructureNode,
  InfrastructureStatus,
} from "../types/disaster";
import type { ShelterNode } from "../types/domain";

/**
 * Creates a simplified educational infrastructure dependency network for the city.
 * North and South Power Substations supply Hospitals, Shelters, Stations, and Traffic Signals.
 */
export function createInfrastructureNetwork(
  city: CityLayout,
): InfrastructureNode[] {
  const nodes: InfrastructureNode[] = [
    {
      id: "infra-sub-north",
      name: "North Grid Substation",
      category: "POWER_SUBSTATION",
      status: "ONLINE",
      damageLevel: 0,
      capacityMultiplier: 1,
      dependsOnIds: [],
      roadNodeId: "N_1_2",
      position: { x: -5, y: 0, z: -15 },
      restorationProgress: 100,
    },
    {
      id: "infra-sub-south",
      name: "South Basin Substation",
      category: "POWER_SUBSTATION",
      status: "ONLINE",
      damageLevel: 0,
      capacityMultiplier: 1,
      dependsOnIds: [],
      roadNodeId: "N_4_2",
      position: { x: -5, y: 0, z: 15 },
      restorationProgress: 100,
    },
  ];

  for (const b of city.buildings) {
    const isNorth = b.position.z < 0;
    const subId = isNorth ? "infra-sub-north" : "infra-sub-south";

    if (b.category === "HOSPITAL") {
      nodes.push({
        id: `infra-${b.id}`,
        name: b.name,
        category: "HOSPITAL",
        status: "ONLINE",
        damageLevel: 0,
        capacityMultiplier: 1,
        dependsOnIds: [subId],
        buildingId: b.id,
        roadNodeId: b.roadNodeId,
        position: { ...b.position },
        restorationProgress: 100,
      });
    } else if (b.category === "SHELTER") {
      nodes.push({
        id: `infra-${b.id}`,
        name: b.name,
        category: "SHELTER",
        status: "ONLINE",
        damageLevel: 0,
        capacityMultiplier: 1,
        dependsOnIds: [subId],
        buildingId: b.id,
        roadNodeId: b.roadNodeId,
        position: { ...b.position },
        restorationProgress: 100,
      });
    } else if (
      b.category === "FIRE_STATION" ||
      b.category === "POLICE_STATION" ||
      b.category === "RESCUE_STATION"
    ) {
      nodes.push({
        id: `infra-${b.id}`,
        name: b.name,
        category: "EMERGENCY_STATION",
        status: "ONLINE",
        damageLevel: 0,
        capacityMultiplier: 1,
        dependsOnIds: [subId],
        buildingId: b.id,
        roadNodeId: b.roadNodeId,
        position: { ...b.position },
        restorationProgress: 100,
      });
    }
  }

  nodes.push(
    {
      id: "infra-traffic-north",
      name: "North Corridor Traffic Grid",
      category: "TRAFFIC_SIGNAL",
      status: "ONLINE",
      damageLevel: 0,
      capacityMultiplier: 1,
      dependsOnIds: ["infra-sub-north"],
      roadNodeId: "N_1_2",
      position: { x: -5, y: 0, z: -15 },
      restorationProgress: 100,
    },
    {
      id: "infra-traffic-south",
      name: "South Corridor Traffic Grid",
      category: "TRAFFIC_SIGNAL",
      status: "ONLINE",
      damageLevel: 0,
      capacityMultiplier: 1,
      dependsOnIds: ["infra-sub-south"],
      roadNodeId: "N_4_2",
      position: { x: -5, y: 0, z: 15 },
      restorationProgress: 100,
    },
    {
      id: "infra-comm-central",
      name: "Central Emergency Comm Tower",
      category: "COMM_TOWER",
      status: "ONLINE",
      damageLevel: 0,
      capacityMultiplier: 1,
      dependsOnIds: ["infra-sub-north", "infra-sub-south"],
      roadNodeId: "N_2_2",
      position: { x: -5, y: 0, z: -5 },
      restorationProgress: 100,
    },
  );

  return nodes;
}

export interface InfrastructureUpdateResult {
  infrastructure: InfrastructureNode[];
  city: CityLayout;
  shelters: ShelterNode[];
  causalEvents: Omit<CausalEvent, "id">[];
}

/**
 * Propagates power and dependency failures across hospitals, shelters, and traffic signals.
 */
export function updateInfrastructureSystem(
  infrastructure: InfrastructureNode[],
  city: CityLayout,
  shelters: ShelterNode[],
  elapsedSeconds: number,
  parentEventId?: string,
): InfrastructureUpdateResult {
  const byId = new Map(infrastructure.map((n) => [n.id, { ...n }]));
  const causalEvents: Omit<CausalEvent, "id">[] = [];

  // Propagate parent dependency status
  for (const node of byId.values()) {
    if (node.dependsOnIds.length === 0) continue;
    const prevStatus = node.status;
    const parents = node.dependsOnIds
      .map((id) => byId.get(id))
      .filter(Boolean) as InfrastructureNode[];
    const allParentsOffline =
      parents.length > 0 && parents.every((p) => p.status === "OFFLINE");
    const anyParentDegraded = parents.some((p) => p.status !== "ONLINE");

    let nextStatus: InfrastructureStatus = "ONLINE";
    let nextMultiplier = 1.0;

    if (node.damageLevel >= 0.8 || allParentsOffline) {
      nextStatus = "OFFLINE";
      nextMultiplier = node.category === "HOSPITAL" ? 0.55 : 0.65;
    } else if (node.damageLevel >= 0.35 || anyParentDegraded) {
      nextStatus = "DEGRADED";
      nextMultiplier = 0.78;
    }

    node.status = nextStatus;
    node.capacityMultiplier = nextMultiplier;

    if (prevStatus === "ONLINE" && nextStatus !== "ONLINE") {
      causalEvents.push({
        timestampSec: elapsedSeconds,
        category: "INFRASTRUCTURE_FAILURE",
        description: `${node.name} transitioned to ${nextStatus} due to upstream power/damage.`,
        entityIds: [node.id, ...node.dependsOnIds],
        parentEventIds: parentEventId ? [parentEventId] : [],
        stateChanges: [
          `${node.name} capacity multiplier -> ${Math.round(nextMultiplier * 100)}%`,
        ],
        severity: nextStatus === "OFFLINE" ? "CRITICAL" : "WARNING",
        origin: "SIMULATION",
      });
    }
  }

  const updatedNodes = Array.from(byId.values());

  // Apply hospital/shelter powerOnline & capacity effects
  const nextShelters = shelters.map((s) => {
    const infra = updatedNodes.find((n) => n.buildingId === s.id);
    if (!infra) return s;
    const powerOnline = infra.status === "ONLINE";
    return {
      ...s,
      powerOnline,
    };
  });

  // Apply traffic signal congestion penalty on road edges
  const northTrafficDown = byId.get("infra-traffic-north")?.status !== "ONLINE";
  const southTrafficDown = byId.get("infra-traffic-south")?.status !== "ONLINE";

  const nextEdges = { ...city.roadGraph.edges };
  for (const [id, edge] of Object.entries(city.roadGraph.edges)) {
    const from = city.roadGraph.nodes[edge.fromNodeId];
    const isNorth = from && from.position.z < 0;
    const affected = isNorth ? northTrafficDown : southTrafficDown;
    const nextCongestion = affected ? 1.55 : 1.0;
    if (edge.congestionFactor !== nextCongestion) {
      nextEdges[id] = { ...edge, congestionFactor: nextCongestion };
    }
  }

  return {
    infrastructure: updatedNodes,
    city: {
      ...city,
      roadGraph: {
        ...city.roadGraph,
        edges: nextEdges,
      },
    },
    shelters: nextShelters,
    causalEvents,
  };
}
