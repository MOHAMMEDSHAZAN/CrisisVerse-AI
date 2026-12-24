import { generateBengaluruInspiredCity } from "../city/cityGenerator";
import type {
  CivilianGroup,
  DisasterScenario,
  EmergencyTask,
  EmergencyUnit,
  ShelterNode,
} from "../types/domain";

export const OPERATION_RISING_WATERS_SEED = 20261224;

export interface RisingWatersBundle {
  scenario: DisasterScenario;
  initialCivilians: CivilianGroup[];
  initialTasks: EmergencyTask[];
}

export function createOperationRisingWatersScenario(
  seed = OPERATION_RISING_WATERS_SEED,
  floodIntensity = 1.0,
): RisingWatersBundle {
  const city = generateBengaluruInspiredCity(seed);

  const shelterBuildings = city.buildings.filter(
    (b) => b.category === "SHELTER" || b.category === "HOSPITAL",
  );

  const shelters: ShelterNode[] = shelterBuildings.map((b, idx) => ({
    id: b.id,
    name: b.name,
    position: { ...b.position },
    geoPosition: {
      lat: 12.9716 + b.position.z * 0.0005,
      lng: 77.5946 + b.position.x * 0.0005,
    },
    capacity: b.capacity,
    occupied: 15 + idx * 8,
    powerOnline: true,
    medicalSupplyPercent: b.category === "HOSPITAL" ? 95 : 85,
    kind: b.category === "HOSPITAL" ? "HOSPITAL" : "SHELTER",
    roadNodeId: b.roadNodeId,
  }));

  const fireStation = city.buildings.find((b) => b.category === "FIRE_STATION");
  const policeStation = city.buildings.find(
    (b) => b.category === "POLICE_STATION",
  );
  const rescueStation = city.buildings.find(
    (b) => b.category === "RESCUE_STATION",
  );
  const primaryHospital = city.buildings.find((b) => b.category === "HOSPITAL");

  const nodePos = (nodeId: string) =>
    city.roadGraph.nodes[nodeId]?.position ?? { x: 0, y: 0, z: 0 };

  const ambNode = primaryHospital?.roadNodeId ?? "N_0_0";
  const fireNode = fireStation?.roadNodeId ?? "N_0_1";
  const polNode = policeStation?.roadNodeId ?? "N_0_4";
  const resNode = rescueStation?.roadNodeId ?? "N_4_2";

  const units: EmergencyUnit[] = [
    {
      id: "unit-amb-1",
      callsign: "AMB-01",
      type: "AMBULANCE",
      status: "IDLE",
      position: { ...nodePos(ambNode) },
      targetPosition: null,
      assignedTargetId: null,
      fuelPercent: 100,
      capacity: 12,
      onboardCount: 0,
      speed: 7.2,
      available: true,
      currentTask: null,
      currentRoadNodeId: ambNode,
      homeRoadNodeId: ambNode,
      routeWaypoints: [],
      routeNodeIds: [],
      taskProgressPercent: 0,
      targetShelterId: null,
    },
    {
      id: "unit-fire-1",
      callsign: "FIRE-02",
      type: "FIRE_TRUCK",
      status: "IDLE",
      position: { ...nodePos(fireNode) },
      targetPosition: null,
      assignedTargetId: null,
      fuelPercent: 100,
      capacity: 18,
      onboardCount: 0,
      speed: 6.2,
      available: true,
      currentTask: null,
      currentRoadNodeId: fireNode,
      homeRoadNodeId: fireNode,
      routeWaypoints: [],
      routeNodeIds: [],
      taskProgressPercent: 0,
      targetShelterId: null,
    },
    {
      id: "unit-pol-1",
      callsign: "POL-03",
      type: "POLICE_VEHICLE",
      status: "IDLE",
      position: { ...nodePos(polNode) },
      targetPosition: null,
      assignedTargetId: null,
      fuelPercent: 100,
      capacity: 10,
      onboardCount: 0,
      speed: 8.0,
      available: true,
      currentTask: null,
      currentRoadNodeId: polNode,
      homeRoadNodeId: polNode,
      routeWaypoints: [],
      routeNodeIds: [],
      taskProgressPercent: 0,
      targetShelterId: null,
    },
    {
      id: "unit-res-1",
      callsign: "RESCUE-04",
      type: "RESCUE_VEHICLE",
      status: "IDLE",
      position: { ...nodePos(resNode) },
      targetPosition: null,
      assignedTargetId: null,
      fuelPercent: 100,
      capacity: 24,
      onboardCount: 0,
      speed: 6.5,
      available: true,
      currentTask: null,
      currentRoadNodeId: resNode,
      homeRoadNodeId: resNode,
      routeWaypoints: [],
      routeNodeIds: [],
      taskProgressPercent: 0,
      targetShelterId: null,
    },
  ];

  // Select 4 low-lying buildings near the canal for stranded/injured civilians
  const candidateBuildings = city.buildings.filter(
    (b) =>
      (b.category === "RESIDENTIAL" ||
        b.category === "APARTMENT" ||
        b.category === "SCHOOL" ||
        b.category === "COMMERCIAL") &&
      Math.abs(b.position.z) <= 13,
  );

  const selectedTargets = candidateBuildings.slice(0, 4);
  const initialCivilians: CivilianGroup[] = selectedTargets.map((b, idx) => ({
    id: `civ-grp-${idx + 1}`,
    label: `${b.name} Residents`,
    count: 10 + idx * 4,
    status: idx === 1 ? "INJURED" : "STRANDED",
    position: { ...b.position },
    roadNodeId: b.roadNodeId,
    buildingId: b.id,
    assignedUnitId: null,
    shelterId: null,
    healthPercent: idx === 1 ? 68 : 90,
    waitTimeSeconds: 0,
  }));

  const initialTasks: EmergencyTask[] = initialCivilians.map((civ, idx) => ({
    id: `task-${idx + 1}`,
    title:
      civ.status === "INJURED"
        ? `Medical Evac: ${civ.label}`
        : `Flood Rescue: ${civ.label}`,
    description: `${civ.count} civilians ${civ.status.toLowerCase()} near rising canal waters.`,
    type: civ.status === "INJURED" ? "MEDICAL" : "RESCUE",
    priority:
      civ.status === "INJURED" ? "CRITICAL" : idx === 0 ? "HIGH" : "MEDIUM",
    targetPosition: { ...civ.position },
    targetRoadNodeId: civ.roadNodeId,
    civilianGroupId: civ.id,
    assignedUnitId: null,
    progressPercent: 0,
    completed: false,
    blocked: false,
    createdAtSec: 0,
  }));

  const totalCiviliansToRescue = initialCivilians.reduce(
    (sum, c) => sum + c.count,
    0,
  );

  const scenario: DisasterScenario = {
    id: "operation-rising-waters",
    title: "Operation Rising Waters",
    description:
      "Heavy monsoon rainfall overflows the central drainage canal in a fictional Bengaluru-inspired neighborhood. Rescue stranded civilians and navigate around flooded roads.",
    disasterType: "FLOOD",
    regionName: "Indiranagar-Ulsoor Basin (Fictional Simulation)",
    geoCenter: { lat: 12.9716, lng: 77.5946 },
    gridSizeMeters: 600,
    seed,
    floodIntensity,
    timeLimitSeconds: 360,
    initialPopulationAtRisk: totalCiviliansToRescue,
    initialHazards: [
      {
        id: "haz-canal-west",
        label: "West Canal Overflow",
        type: "FLOOD",
        center: { x: -12, y: 0, z: -2 },
        geoCenter: { lat: 12.971, lng: 77.591 },
        radiusMeters: 210,
        intensity: 0.62,
        spreadRate: 1.4,
        severity: "HIGH",
      },
      {
        id: "haz-canal-east",
        label: "East Basin Surge",
        type: "FLOOD",
        center: { x: 11, y: 0, z: 3 },
        geoCenter: { lat: 12.972, lng: 77.598 },
        radiusMeters: 175,
        intensity: 0.56,
        spreadRate: 1.15,
        severity: "MODERATE",
      },
    ],
    shelters,
    units,
    objectives: [
      {
        id: "obj-rescue-all",
        description: `Rescue & shelter all ${totalCiviliansToRescue} stranded civilians`,
        completed: false,
        currentValue: 0,
        targetValue: totalCiviliansToRescue,
      },
      {
        id: "obj-low-casualties",
        description: "Keep simulated casualties below 5",
        completed: true,
        currentValue: 0,
        targetValue: 5,
      },
    ],
  };

  return { scenario, initialCivilians, initialTasks };
}
