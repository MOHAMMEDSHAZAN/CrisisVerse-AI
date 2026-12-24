import { generateBengaluruInspiredCity } from "../city/cityGenerator";
import { applyEarthquakeShock } from "../disaster/earthquakeSystem";
import {
  createInfrastructureNetwork,
  updateInfrastructureSystem,
} from "../disaster/infrastructureSystem";
import type { CityLayout } from "../types/city";
import type { FireCell, InfrastructureNode } from "../types/disaster";
import type {
  CivilianGroup,
  DisasterScenario,
  DisasterType,
  EmergencyTask,
  EmergencyUnit,
  ShelterNode,
} from "../types/domain";
import { SeededRandom } from "../utils/prng";
import {
  OPERATION_RISING_WATERS_SEED,
  createOperationRisingWatersScenario,
} from "./operationRisingWaters";

export interface MissionBundle {
  scenario: DisasterScenario;
  city: CityLayout;
  initialCivilians: CivilianGroup[];
  initialTasks: EmergencyTask[];
  initialFires: FireCell[];
  initialInfrastructure: InfrastructureNode[];
}

export interface SandboxConfig {
  seed: number;
  title: string;
  disasterType: DisasterType;
  severity: number; // 0.5 to 2.0
  unitCount: number; // 2 to 8
  civilianCount: number; // 10 to 120
  hospitalCapacity: number; // 60 to 400
  shelterCapacity: number; // 100 to 600
  durationSeconds: number; // 120 to 900
}

export const DEFAULT_SANDBOX_CONFIG: SandboxConfig = {
  seed: 424242,
  title: "Custom Sandbox Exercise",
  disasterType: "MULTI_HAZARD",
  severity: 1.0,
  unitCount: 4,
  civilianCount: 48,
  hospitalCapacity: 180,
  shelterCapacity: 300,
  durationSeconds: 360,
};

export function validateSandboxConfig(raw: Partial<SandboxConfig>): {
  valid: boolean;
  errors: string[];
  sanitized: SandboxConfig;
} {
  const errors: string[] = [];
  const seed = Number.isFinite(raw.seed)
    ? Math.max(1, Math.floor(raw.seed!))
    : DEFAULT_SANDBOX_CONFIG.seed;
  const severity = Number(raw.severity ?? DEFAULT_SANDBOX_CONFIG.severity);
  const unitCount = Math.floor(
    Number(raw.unitCount ?? DEFAULT_SANDBOX_CONFIG.unitCount),
  );
  const civilianCount = Math.floor(
    Number(raw.civilianCount ?? DEFAULT_SANDBOX_CONFIG.civilianCount),
  );
  const hospitalCapacity = Math.floor(
    Number(raw.hospitalCapacity ?? DEFAULT_SANDBOX_CONFIG.hospitalCapacity),
  );
  const shelterCapacity = Math.floor(
    Number(raw.shelterCapacity ?? DEFAULT_SANDBOX_CONFIG.shelterCapacity),
  );
  const durationSeconds = Math.floor(
    Number(raw.durationSeconds ?? DEFAULT_SANDBOX_CONFIG.durationSeconds),
  );

  if (severity < 0.5 || severity > 2.0)
    errors.push("Severity must be between 0.5 and 2.0.");
  if (unitCount < 2 || unitCount > 8)
    errors.push("Unit count must be between 2 and 8.");
  if (civilianCount < 10 || civilianCount > 120) {
    errors.push("Civilian population must be between 10 and 120.");
  }
  if (hospitalCapacity < 60 || hospitalCapacity > 400) {
    errors.push("Hospital capacity must be between 60 and 400.");
  }
  if (shelterCapacity < 100 || shelterCapacity > 600) {
    errors.push("Shelter capacity must be between 100 and 600.");
  }
  if (durationSeconds < 120 || durationSeconds > 900) {
    errors.push("Mission duration must be between 120s and 900s.");
  }

  const sanitized: SandboxConfig = {
    seed,
    title: (raw.title ?? DEFAULT_SANDBOX_CONFIG.title).slice(0, 60),
    disasterType: raw.disasterType ?? DEFAULT_SANDBOX_CONFIG.disasterType,
    severity: Math.min(
      2.0,
      Math.max(0.5, Number.isFinite(severity) ? severity : 1.0),
    ),
    unitCount: Math.min(
      8,
      Math.max(2, Number.isFinite(unitCount) ? unitCount : 4),
    ),
    civilianCount: Math.min(
      120,
      Math.max(10, Number.isFinite(civilianCount) ? civilianCount : 48),
    ),
    hospitalCapacity: Math.min(
      400,
      Math.max(60, Number.isFinite(hospitalCapacity) ? hospitalCapacity : 180),
    ),
    shelterCapacity: Math.min(
      600,
      Math.max(100, Number.isFinite(shelterCapacity) ? shelterCapacity : 300),
    ),
    durationSeconds: Math.min(
      900,
      Math.max(120, Number.isFinite(durationSeconds) ? durationSeconds : 360),
    ),
  };

  return { valid: errors.length === 0, errors, sanitized };
}

export interface CampaignMissionMeta {
  id: string;
  missionCode: string;
  title: string;
  disasterType: DisasterType;
  difficulty: "STANDARD" | "HARD" | "EXTREME";
  description: string;
  seed: number;
}

export const CAMPAIGN_MISSIONS: CampaignMissionMeta[] = [
  {
    id: "operation-rising-waters",
    missionCode: "M-01",
    title: "Operation Rising Waters",
    disasterType: "FLOOD",
    difficulty: "STANDARD",
    description:
      "Monsoon storm surge overflows the drainage canal. Rescue stranded residents and reroute around flooded streets.",
    seed: OPERATION_RISING_WATERS_SEED,
  },
  {
    id: "faultline-protocol",
    missionCode: "M-02",
    title: "Faultline Protocol",
    disasterType: "EARTHQUAKE",
    difficulty: "HARD",
    description:
      "A simulated 6.2M tremor damages urban structures, blocks roads with debris, and injures civilians requiring hospital care.",
    seed: 20260214,
  },
  {
    id: "ember-cascade",
    missionCode: "M-03",
    title: "Ember Cascade",
    disasterType: "WILDFIRE",
    difficulty: "HARD",
    description:
      "Multiple urban building fires threaten adjacent neighborhoods. Deploy fire trucks to suppress blazes while evacuating residents.",
    seed: 20260319,
  },
  {
    id: "blackout-protocol",
    missionCode: "M-04",
    title: "Blackout Protocol",
    disasterType: "POWER_OUTAGE",
    difficulty: "HARD",
    description:
      "A substation failure degrades hospital capacity and disables traffic signals. Restore grid power and evacuate vulnerable citizens.",
    seed: 20260422,
  },
  {
    id: "chain-reaction",
    missionCode: "M-05",
    title: "Chain Reaction",
    disasterType: "MULTI_HAZARD",
    difficulty: "EXTREME",
    description:
      "Cascading floodwaters, substation failure, and an active urban fire test your tactical prioritization and resource allocation.",
    seed: 20260530,
  },
];

function buildStandardUnits(city: CityLayout, count = 4): EmergencyUnit[] {
  const nodePos = (nodeId: string) =>
    city.roadGraph.nodes[nodeId]?.position ?? { x: 0, y: 0, z: 0 };

  const fireStation = city.buildings.find((b) => b.category === "FIRE_STATION");
  const policeStation = city.buildings.find(
    (b) => b.category === "POLICE_STATION",
  );
  const rescueStation = city.buildings.find(
    (b) => b.category === "RESCUE_STATION",
  );
  const hospital = city.buildings.find((b) => b.category === "HOSPITAL");

  const templates: Array<{
    type: EmergencyUnit["type"];
    prefix: string;
    node: string;
    speed: number;
    cap: number;
  }> = [
    {
      type: "AMBULANCE",
      prefix: "AMB",
      node: hospital?.roadNodeId ?? "N_0_0",
      speed: 7.4,
      cap: 12,
    },
    {
      type: "FIRE_TRUCK",
      prefix: "FIRE",
      node: fireStation?.roadNodeId ?? "N_0_1",
      speed: 6.4,
      cap: 18,
    },
    {
      type: "POLICE_VEHICLE",
      prefix: "POL",
      node: policeStation?.roadNodeId ?? "N_0_4",
      speed: 8.2,
      cap: 10,
    },
    {
      type: "RESCUE_VEHICLE",
      prefix: "RESCUE",
      node: rescueStation?.roadNodeId ?? "N_4_2",
      speed: 6.8,
      cap: 24,
    },
  ];

  const units: EmergencyUnit[] = [];
  for (let i = 0; i < count; i++) {
    const t = templates[i % templates.length];
    const num = String(i + 1).padStart(2, "0");
    units.push({
      id: `unit-${t.prefix.toLowerCase()}-${i + 1}`,
      callsign: `${t.prefix}-${num}`,
      type: t.type,
      status: "IDLE",
      position: { ...nodePos(t.node) },
      targetPosition: null,
      assignedTargetId: null,
      fuelPercent: 100,
      capacity: t.cap,
      onboardCount: 0,
      speed: t.speed,
      available: true,
      currentTask: null,
      currentRoadNodeId: t.node,
      homeRoadNodeId: t.node,
      routeWaypoints: [],
      routeNodeIds: [],
      taskProgressPercent: 0,
      targetShelterId: null,
    });
  }
  return units;
}

function buildSheltersFromCity(
  city: CityLayout,
  hospitalCapacityOverride?: number,
  shelterCapacityOverride?: number,
): ShelterNode[] {
  return city.buildings
    .filter((b) => b.category === "SHELTER" || b.category === "HOSPITAL")
    .map((b, idx) => ({
      id: b.id,
      name: b.name,
      position: { ...b.position },
      geoPosition: {
        lat: 12.9716 + b.position.z * 0.0005,
        lng: 77.5946 + b.position.x * 0.0005,
      },
      capacity:
        b.category === "HOSPITAL"
          ? (hospitalCapacityOverride ?? b.capacity)
          : (shelterCapacityOverride ?? b.capacity),
      occupied: 12 + idx * 6,
      powerOnline: true,
      medicalSupplyPercent: b.category === "HOSPITAL" ? 95 : 85,
      kind: b.category === "HOSPITAL" ? "HOSPITAL" : "SHELTER",
      roadNodeId: b.roadNodeId,
    }));
}

export function createMissionBundle(
  missionId: string,
  severityMultiplier = 1.0,
): MissionBundle {
  if (missionId === "operation-rising-waters") {
    const b = createOperationRisingWatersScenario(
      OPERATION_RISING_WATERS_SEED,
      severityMultiplier,
    );
    const city = generateBengaluruInspiredCity(OPERATION_RISING_WATERS_SEED);
    const infra = createInfrastructureNetwork(city);
    return {
      scenario: {
        ...b.scenario,
        missionCode: "M-01",
        difficulty: "STANDARD",
      },
      city,
      initialCivilians: b.initialCivilians,
      initialTasks: b.initialTasks,
      initialFires: [],
      initialInfrastructure: infra,
    };
  }

  const meta =
    CAMPAIGN_MISSIONS.find((m) => m.id === missionId) ?? CAMPAIGN_MISSIONS[1];
  const rng = new SeededRandom(meta.seed);
  let city = generateBengaluruInspiredCity(meta.seed);
  let shelters = buildSheltersFromCity(city);
  let infra = createInfrastructureNetwork(city);
  const units = buildStandardUnits(city, 4);

  const candidateBuildings = city.buildings.filter(
    (b) =>
      b.category === "RESIDENTIAL" ||
      b.category === "APARTMENT" ||
      b.category === "COMMERCIAL" ||
      b.category === "SCHOOL",
  );

  const initialCivilians: CivilianGroup[] = [];
  const initialTasks: EmergencyTask[] = [];
  const initialFires: FireCell[] = [];
  const initialHazards: DisasterScenario["initialHazards"] = [];

  if (missionId === "faultline-protocol") {
    const shock = applyEarthquakeShock(
      city,
      { x: 0, y: 0, z: -5 },
      0.85 * severityMultiplier,
      rng,
      0,
    );
    city = shock.city;
    initialHazards.push({
      id: "haz-quake-1",
      label: "Primary Seismic Epicenter",
      type: "EARTHQUAKE",
      center: { x: 0, y: 0, z: -5 },
      geoCenter: { lat: 12.9716, lng: 77.5946 },
      radiusMeters: 260,
      intensity: 0.78,
      spreadRate: 0,
      severity: "CRITICAL",
    });

    const targets = candidateBuildings.slice(0, 4);
    targets.forEach((b, idx) => {
      const injured = idx % 2 === 0;
      const count = 12 + idx * 3;
      const civId = `civ-eq-${idx + 1}`;
      initialCivilians.push({
        id: civId,
        label: `${b.name} ${injured ? "Injured" : "Stranded"}`,
        count,
        status: injured ? "INJURED" : "STRANDED",
        position: { ...b.position },
        roadNodeId: b.roadNodeId,
        buildingId: b.id,
        assignedUnitId: null,
        shelterId: null,
        healthPercent: injured ? 62 : 88,
        waitTimeSeconds: 0,
      });
      initialTasks.push({
        id: `task-eq-${idx + 1}`,
        title: `${injured ? "Medical Evac" : "Debris Rescue"}: ${b.name}`,
        description: `${count} civilians affected by seismic structural damage.`,
        type: injured ? "MEDICAL" : "RESCUE",
        priority: injured ? "CRITICAL" : "HIGH",
        targetPosition: { ...b.position },
        targetRoadNodeId: b.roadNodeId,
        civilianGroupId: civId,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    });
  } else if (missionId === "ember-cascade") {
    const fireTargets = candidateBuildings.slice(0, 3);
    fireTargets.forEach((b, idx) => {
      b.onFire = true;
      b.damageState = "MINOR_DAMAGE";
      const fireId = `fire-${b.id}`;
      initialFires.push({
        id: fireId,
        buildingId: b.id,
        position: { ...b.position },
        roadNodeId: b.roadNodeId,
        intensity: 0.45 + idx * 0.1,
        spreadTimerSec: 0,
        extinguished: false,
      });
      initialTasks.push({
        id: `task-fire-${idx + 1}`,
        title: `Suppress Fire: ${b.name}`,
        description: `Active urban fire threatening adjacent blocks. Requires FIRE_TRUCK.`,
        type: "FIRE_SUPPRESSION",
        priority: "CRITICAL",
        targetPosition: { ...b.position },
        targetRoadNodeId: b.roadNodeId,
        civilianGroupId: null,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    });

    candidateBuildings.slice(3, 5).forEach((b, idx) => {
      const civId = `civ-fire-${idx + 1}`;
      const count = 14 + idx * 4;
      initialCivilians.push({
        id: civId,
        label: `${b.name} Evacuees`,
        count,
        status: "STRANDED",
        position: { ...b.position },
        roadNodeId: b.roadNodeId,
        buildingId: b.id,
        assignedUnitId: null,
        shelterId: null,
        healthPercent: 85,
        waitTimeSeconds: 0,
      });
      initialTasks.push({
        id: `task-evac-${idx + 1}`,
        title: `Evacuate: ${b.name}`,
        description: `${count} residents threatened by nearby urban fire.`,
        type: "EVACUATE",
        priority: "HIGH",
        targetPosition: { ...b.position },
        targetRoadNodeId: b.roadNodeId,
        civilianGroupId: civId,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    });
  } else if (missionId === "blackout-protocol") {
    const northSub = infra.find((n) => n.id === "infra-sub-north");
    if (northSub) {
      northSub.status = "OFFLINE";
      northSub.damageLevel = 0.9;
      northSub.capacityMultiplier = 0;
      northSub.restorationProgress = 0;

      initialTasks.push({
        id: "task-power-north",
        title: `Restore ${northSub.name}`,
        description:
          "Substation offline! Hospitals degraded and north traffic signals disabled.",
        type: "RESTORE_POWER",
        priority: "CRITICAL",
        targetPosition: { ...northSub.position },
        targetRoadNodeId: northSub.roadNodeId,
        civilianGroupId: null,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    }

    const infraUpdate = updateInfrastructureSystem(infra, city, shelters, 0);
    infra = infraUpdate.infrastructure;
    city = infraUpdate.city;
    shelters = infraUpdate.shelters;

    candidateBuildings.slice(0, 3).forEach((b, idx) => {
      const civId = `civ-bo-${idx + 1}`;
      const count = 12 + idx * 4;
      initialCivilians.push({
        id: civId,
        label: `${b.name} Residents`,
        count,
        status: idx === 0 ? "INJURED" : "STRANDED",
        position: { ...b.position },
        roadNodeId: b.roadNodeId,
        buildingId: b.id,
        assignedUnitId: null,
        shelterId: null,
        healthPercent: idx === 0 ? 72 : 90,
        waitTimeSeconds: 0,
      });
      initialTasks.push({
        id: `task-bo-${idx + 1}`,
        title: `Blackout Rescue: ${b.name}`,
        description: `${count} citizens needing evacuation amid signal outage.`,
        type: idx === 0 ? "MEDICAL" : "RESCUE",
        priority: idx === 0 ? "CRITICAL" : "HIGH",
        targetPosition: { ...b.position },
        targetRoadNodeId: b.roadNodeId,
        civilianGroupId: civId,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    });
  } else {
    // Mission 05: Chain Reaction (Flood + Power Outage + Fire)
    initialHazards.push({
      id: "haz-chain-flood",
      label: "Basin Flash Surge",
      type: "FLOOD",
      center: { x: -10, y: 0, z: -2 },
      geoCenter: { lat: 12.971, lng: 77.592 },
      radiusMeters: 195,
      intensity: 0.6,
      spreadRate: 1.35,
      severity: "HIGH",
    });

    const southSub = infra.find((n) => n.id === "infra-sub-south");
    if (southSub) {
      southSub.status = "OFFLINE";
      southSub.damageLevel = 0.85;
      southSub.capacityMultiplier = 0;
      southSub.restorationProgress = 0;
      initialTasks.push({
        id: "task-chain-power",
        title: `Restore ${southSub.name}`,
        description:
          "Flooding tripped South Substation. Restore power to stabilize shelters.",
        type: "RESTORE_POWER",
        priority: "HIGH",
        targetPosition: { ...southSub.position },
        targetRoadNodeId: southSub.roadNodeId,
        civilianGroupId: null,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    }

    const infraUpdate = updateInfrastructureSystem(infra, city, shelters, 0);
    infra = infraUpdate.infrastructure;
    city = infraUpdate.city;
    shelters = infraUpdate.shelters;

    const fireBld = candidateBuildings[2];
    if (fireBld) {
      fireBld.onFire = true;
      initialFires.push({
        id: `fire-${fireBld.id}`,
        buildingId: fireBld.id,
        position: { ...fireBld.position },
        roadNodeId: fireBld.roadNodeId,
        intensity: 0.55,
        spreadTimerSec: 0,
        extinguished: false,
      });
      initialTasks.push({
        id: "task-chain-fire",
        title: `Suppress Fire: ${fireBld.name}`,
        description:
          "Electrical short ignited building fire. Requires FIRE_TRUCK.",
        type: "FIRE_SUPPRESSION",
        priority: "CRITICAL",
        targetPosition: { ...fireBld.position },
        targetRoadNodeId: fireBld.roadNodeId,
        civilianGroupId: null,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    }

    candidateBuildings.slice(0, 2).forEach((b, idx) => {
      const civId = `civ-chain-${idx + 1}`;
      const count = 14 + idx * 4;
      initialCivilians.push({
        id: civId,
        label: `${b.name} Citizens`,
        count,
        status: idx === 0 ? "INJURED" : "STRANDED",
        position: { ...b.position },
        roadNodeId: b.roadNodeId,
        buildingId: b.id,
        assignedUnitId: null,
        shelterId: null,
        healthPercent: idx === 0 ? 68 : 86,
        waitTimeSeconds: 0,
      });
      initialTasks.push({
        id: `task-chain-res-${idx + 1}`,
        title: `Emergency Evac: ${b.name}`,
        description: `${count} civilians trapped by cascading hazards.`,
        type: idx === 0 ? "MEDICAL" : "RESCUE",
        priority: "CRITICAL",
        targetPosition: { ...b.position },
        targetRoadNodeId: b.roadNodeId,
        civilianGroupId: civId,
        assignedUnitId: null,
        progressPercent: 0,
        completed: false,
        blocked: false,
        createdAtSec: 0,
      });
    });
  }

  const totalPop = initialCivilians.reduce((sum, c) => sum + c.count, 0);
  const objectives: DisasterScenario["objectives"] = [];
  if (totalPop > 0) {
    objectives.push({
      id: "obj-rescue-all",
      description: `Rescue & shelter all ${totalPop} affected civilians`,
      completed: false,
      currentValue: 0,
      targetValue: totalPop,
    });
  }
  if (initialFires.length > 0) {
    objectives.push({
      id: "obj-contain-fires",
      description: "Extinguish all active urban fires",
      completed: false,
      currentValue: 0,
      targetValue: initialFires.length,
    });
  }
  if (missionId === "blackout-protocol" || missionId === "chain-reaction") {
    objectives.push({
      id: "obj-restore-power",
      description: "Restore offline power substations",
      completed: false,
      currentValue: 0,
      targetValue: 1,
    });
  }
  objectives.push({
    id: "obj-low-casualties",
    description: "Keep simulated casualties below 5",
    completed: true,
    currentValue: 0,
    targetValue: 5,
  });

  const scenario: DisasterScenario = {
    id: meta.id,
    missionCode: meta.missionCode,
    difficulty: meta.difficulty,
    title: meta.title,
    description: meta.description,
    disasterType: meta.disasterType,
    regionName: city.name,
    geoCenter: { lat: 12.9716, lng: 77.5946 },
    gridSizeMeters: 600,
    seed: meta.seed,
    floodIntensity: severityMultiplier,
    fireIntensity: severityMultiplier,
    earthquakeSeverity: severityMultiplier,
    timeLimitSeconds: meta.difficulty === "EXTREME" ? 420 : 360,
    initialPopulationAtRisk: totalPop,
    initialHazards,
    shelters,
    units,
    objectives,
  };

  return {
    scenario,
    city,
    initialCivilians,
    initialTasks,
    initialFires,
    initialInfrastructure: infra,
  };
}

export function createSandboxMissionBundle(
  rawConfig: Partial<SandboxConfig>,
): MissionBundle {
  const { sanitized } = validateSandboxConfig(rawConfig);
  const baseMissionId =
    sanitized.disasterType === "FLOOD"
      ? "operation-rising-waters"
      : sanitized.disasterType === "EARTHQUAKE"
        ? "faultline-protocol"
        : sanitized.disasterType === "WILDFIRE"
          ? "ember-cascade"
          : sanitized.disasterType === "POWER_OUTAGE"
            ? "blackout-protocol"
            : "chain-reaction";

  const bundle = createMissionBundle(baseMissionId, sanitized.severity);
  const city = generateBengaluruInspiredCity(sanitized.seed);
  const units = buildStandardUnits(city, sanitized.unitCount);
  const shelters = buildSheltersFromCity(
    city,
    sanitized.hospitalCapacity,
    sanitized.shelterCapacity,
  );

  // Scale civilian counts proportionally to match sanitized.civilianCount
  const currentTotal = Math.max(
    1,
    bundle.initialCivilians.reduce((s, c) => s + c.count, 0),
  );
  const scaledCivilians = bundle.initialCivilians.map((c, idx) => ({
    ...c,
    count: Math.max(
      2,
      idx === 0
        ? Math.max(
            2,
            sanitized.civilianCount -
              (bundle.initialCivilians.length - 1) *
                Math.floor(
                  sanitized.civilianCount / bundle.initialCivilians.length,
                ),
          )
        : Math.floor((c.count / currentTotal) * sanitized.civilianCount),
    ),
  }));
  const totalPop = scaledCivilians.reduce((s, c) => s + c.count, 0);

  return {
    ...bundle,
    city,
    initialCivilians: scaledCivilians,
    scenario: {
      ...bundle.scenario,
      id: `sandbox-${sanitized.seed}`,
      missionCode: "SANDBOX",
      title: sanitized.title,
      seed: sanitized.seed,
      disasterType: sanitized.disasterType,
      timeLimitSeconds: sanitized.durationSeconds,
      initialPopulationAtRisk: totalPop,
      units,
      shelters,
      objectives: bundle.scenario.objectives.map((o) =>
        o.id === "obj-rescue-all"
          ? {
              ...o,
              description: `Rescue & shelter all ${totalPop} civilians`,
              targetValue: totalPop,
            }
          : o,
      ),
    },
  };
}
