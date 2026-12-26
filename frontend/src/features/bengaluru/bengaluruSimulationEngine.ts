import {
  BENGALURU_INDIRANAGAR_DATASET,
  type BengaluruGeoDataset,
} from '@/data/bengaluru/indiranagarUlsoorGeo';
import {
  type GeoAlternativeRoute,
  findBengaluruRoute,
  generateAlternativeBengaluruRoutes,
} from './bengaluruRouter';

export type BengaluruScenarioId =
  | 'bengaluru-ulsoor-monsoon'
  | 'bengaluru-cmh-fire'
  | 'bengaluru-seismic-surge'
  | 'bengaluru-grid-blackout'
  | 'bengaluru-chain-reaction';

export type BengaluruDifficulty = 'STANDARD' | 'MONSOON_SEVERE' | 'CASCADING_CRISIS';
export type GeoVehicleType = 'AMBULANCE' | 'FIRE_TRUCK' | 'RESCUE_BOAT' | 'HAZMAT_UNIT';

export interface GeoScenarioDefinition {
  id: BengaluruScenarioId;
  title: string;
  disasterType: 'FLOOD' | 'FIRE' | 'EARTHQUAKE' | 'BLACKOUT' | 'CASCADING';
  summary: string;
  educationalDisclaimer: string;
  initialHazardNodes: string[];
  initialClosedSegments: string[];
  targetRescues: number;
}

export const BENGALURU_SCENARIOS: GeoScenarioDefinition[] = [
  {
    id: 'bengaluru-ulsoor-monsoon',
    title: 'Ulsoor Lake Monsoon Surge',
    disasterType: 'FLOOD',
    summary:
      'Synthetic urban flooding around Ulsoor Lake & Cambridge Rd requiring boat & ambulance dispatch.',
    educationalDisclaimer:
      'Educational simulation with synthetic terrain assumptions; not a live flood forecast.',
    initialHazardNodes: ['blr-n-15', 'blr-n-21', 'blr-n-22', 'blr-n-28'],
    initialClosedSegments: ['blr-seg-32'],
    targetRescues: 4,
  },
  {
    id: 'bengaluru-cmh-fire',
    title: 'CMH Road Commercial Fire Cascade',
    disasterType: 'FIRE',
    summary: 'Multi-building fire spread along CMH Road & 100 Feet Road commercial corridor.',
    educationalDisclaimer:
      'Simplified educational fire spread model; not a validated fire engineering tool.',
    initialHazardNodes: ['blr-n-24', 'blr-n-25', 'blr-n-18'],
    initialClosedSegments: ['blr-seg-41'],
    targetRescues: 4,
  },
  {
    id: 'bengaluru-seismic-surge',
    title: 'Indiranagar Seismic Rescue',
    disasterType: 'EARTHQUAKE',
    summary: 'Synthetic seismic event causing road debris blockages and structural rescue tasks.',
    educationalDisclaimer:
      'Synthetic seeded damage model; does not represent actual structural vulnerability.',
    initialHazardNodes: ['blr-n-10', 'blr-n-17', 'blr-n-25', 'blr-n-31'],
    initialClosedSegments: ['blr-seg-20', 'blr-seg-44'],
    targetRescues: 4,
  },
  {
    id: 'bengaluru-grid-blackout',
    title: 'BESCOM Grid & Hospital Shortage',
    disasterType: 'BLACKOUT',
    summary:
      'Substation outage reduces Manipal & CMH hospital backup capacity until Hazmat/Utility restores power.',
    educationalDisclaimer:
      'Synthetic dependency graph; does not represent actual BESCOM or hospital topology.',
    initialHazardNodes: ['blr-n-32', 'blr-n-24', 'blr-n-4'],
    initialClosedSegments: [],
    targetRescues: 4,
  },
  {
    id: 'bengaluru-chain-reaction',
    title: 'Bengaluru Cascading Multi-Disaster',
    disasterType: 'CASCADING',
    summary: 'Combined monsoon flooding, CMH fire, road closures, and power grid failure.',
    educationalDisclaimer:
      'Educational multi-hazard simulation for emergency optimization training.',
    initialHazardNodes: ['blr-n-15', 'blr-n-22', 'blr-n-25', 'blr-n-32'],
    initialClosedSegments: ['blr-seg-32', 'blr-seg-41'],
    targetRescues: 5,
  },
];

export interface GeoVehicleState {
  id: string;
  label: string;
  type: GeoVehicleType;
  currentNodeId: string;
  targetNodeId: string | null;
  assignedTaskId: string | null;
  routeNodeIds: string[];
  routeSegmentIds: string[];
  routeStepIndex: number;
  status: 'IDLE' | 'EN_ROUTE' | 'OPERATING';
  x: number;
  z: number;
  lon: number;
  lat: number;
}

export interface GeoRescueTask {
  id: string;
  title: string;
  nodeId: string;
  buildingId: string;
  requiredVehicle: GeoVehicleType;
  urgency: number;
  populationCount: number;
  deadlineTick: number;
  status: 'PENDING' | 'ASSIGNED' | 'COMPLETED' | 'EXPIRED';
}

export interface GeoHazardZone {
  id: string;
  nodeId: string;
  type: 'FLOOD' | 'FIRE' | 'DEBRIS' | 'BLACKOUT';
  severity: number;
  x: number;
  z: number;
  radiusUnits: number;
}

export interface GeoAiRecommendation {
  modelId: string;
  recommendationSource: 'HEURISTIC_RULE_ENGINE';
  compatibilityNote: string;
  vehicleId: string;
  taskId: string;
  score: number;
  reason: string;
  alternatives: GeoAlternativeRoute[];
}

export interface BengaluruSimState {
  schemaVersion: string;
  datasetId: string;
  graphVersion: string;
  scenarioId: BengaluruScenarioId;
  difficulty: BengaluruDifficulty;
  seed: number;
  tick: number;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  resources: number;
  powerGridOnline: boolean;
  hospitalCapacityPct: number;
  totalPopulation: number;
  rescuedPopulation: number;
  casualties: number;
  score: number;
  vehicles: GeoVehicleState[];
  tasks: GeoRescueTask[];
  hazards: GeoHazardZone[];
  closedSegmentIds: string[];
  eventLog: Array<{ tick: number; type: string; message: string }>;
  commandHistory: Array<{ tick: number; action: string; payload: Record<string, string> }>;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialBengaluruState(
  scenarioId: BengaluruScenarioId,
  difficulty: BengaluruDifficulty = 'STANDARD',
  seed = 8080,
  dataset: BengaluruGeoDataset = BENGALURU_INDIRANAGAR_DATASET,
): BengaluruSimState {
  const scenario = BENGALURU_SCENARIOS.find((s) => s.id === scenarioId) ?? BENGALURU_SCENARIOS[0];
  const rng = mulberry32(seed);
  const nodeById = new Map(dataset.nodes.map((n) => [n.id, n]));
  const sevScale =
    difficulty === 'CASCADING_CRISIS' ? 1.25 : difficulty === 'MONSOON_SEVERE' ? 1.1 : 1.0;

  const coordsOf = (nodeId: string) => {
    const n = nodeById.get(nodeId) ?? dataset.nodes[0];
    return { x: n.x, z: n.z, lon: n.lon, lat: n.lat };
  };

  const vehicles: GeoVehicleState[] = [
    {
      id: 'blr-v-amb-1',
      label: 'Ambulance Alpha (Manipal)',
      type: 'AMBULANCE',
      currentNodeId: 'blr-n-4',
      targetNodeId: null,
      assignedTaskId: null,
      routeNodeIds: [],
      routeSegmentIds: [],
      routeStepIndex: 0,
      status: 'IDLE',
      ...coordsOf('blr-n-4'),
    },
    {
      id: 'blr-v-fire-1',
      label: 'Fire Engine Bravo (Halasuru)',
      type: 'FIRE_TRUCK',
      currentNodeId: 'blr-n-15',
      targetNodeId: null,
      assignedTaskId: null,
      routeNodeIds: [],
      routeSegmentIds: [],
      routeStepIndex: 0,
      status: 'IDLE',
      ...coordsOf('blr-n-15'),
    },
    {
      id: 'blr-v-boat-1',
      label: 'Rescue Boat Charlie (Ulsoor)',
      type: 'RESCUE_BOAT',
      currentNodeId: 'blr-n-22',
      targetNodeId: null,
      assignedTaskId: null,
      routeNodeIds: [],
      routeSegmentIds: [],
      routeStepIndex: 0,
      status: 'IDLE',
      ...coordsOf('blr-n-22'),
    },
    {
      id: 'blr-v-haz-1',
      label: 'BESCOM Utility Delta (CMH)',
      type: 'HAZMAT_UNIT',
      currentNodeId: 'blr-n-24',
      targetNodeId: null,
      assignedTaskId: null,
      routeNodeIds: [],
      routeSegmentIds: [],
      routeStepIndex: 0,
      status: 'IDLE',
      ...coordsOf('blr-n-24'),
    },
  ];

  const vehicleTypes: GeoVehicleType[] = ['AMBULANCE', 'FIRE_TRUCK', 'RESCUE_BOAT', 'HAZMAT_UNIT'];
  const tasks: GeoRescueTask[] = [];
  for (let i = 0; i < scenario.targetRescues; i++) {
    const nId = scenario.initialHazardNodes[i % scenario.initialHazardNodes.length];
    const bldg = dataset.buildings[(i * 7 + Math.floor(rng() * 10)) % dataset.buildings.length];
    const reqType =
      scenario.disasterType === 'FLOOD' && i % 2 === 0
        ? 'RESCUE_BOAT'
        : scenario.disasterType === 'FIRE' && i % 2 === 0
          ? 'FIRE_TRUCK'
          : scenario.disasterType === 'BLACKOUT' && i === 0
            ? 'HAZMAT_UNIT'
            : vehicleTypes[i % vehicleTypes.length];
    const pop = 15 + Math.floor(rng() * 20);
    tasks.push({
      id: `blr-task-${i + 1}`,
      title: `${reqType.replace('_', ' ')} Response @ ${nodeById.get(nId)?.label ?? nId}`,
      nodeId: nId,
      buildingId: bldg.id,
      requiredVehicle: reqType,
      urgency: Math.min(1, Number((0.65 + rng() * 0.3 * sevScale).toFixed(2))),
      populationCount: pop,
      deadlineTick: Math.max(25, Math.floor((55 - i * 4) / sevScale)),
      status: 'PENDING',
    });
  }

  const hazards: GeoHazardZone[] = scenario.initialHazardNodes.map((nId, idx) => {
    const n = nodeById.get(nId) ?? dataset.nodes[0];
    const hType: GeoHazardZone['type'] =
      scenario.disasterType === 'FLOOD'
        ? 'FLOOD'
        : scenario.disasterType === 'FIRE'
          ? 'FIRE'
          : scenario.disasterType === 'BLACKOUT'
            ? 'BLACKOUT'
            : scenario.disasterType === 'EARTHQUAKE'
              ? 'DEBRIS'
              : idx % 2 === 0
                ? 'FLOOD'
                : 'FIRE';
    return {
      id: `blr-haz-${idx + 1}`,
      nodeId: nId,
      type: hType,
      severity: Number(Math.min(0.95, (0.55 + idx * 0.1) * sevScale).toFixed(2)),
      x: n.x,
      z: n.z,
      radiusUnits: 4.5 + idx * 0.8,
    };
  });

  const totalPop = tasks.reduce((s, t) => s + t.populationCount, 0);
  const gridOnline = scenario.disasterType !== 'BLACKOUT' && scenario.disasterType !== 'CASCADING';

  return {
    schemaVersion: '8.0.0',
    datasetId: dataset.datasetId,
    graphVersion: 'blr-graph-v1',
    scenarioId,
    difficulty,
    seed,
    tick: 0,
    status: 'RUNNING',
    resources: difficulty === 'CASCADING_CRISIS' ? 85 : 110,
    powerGridOnline: gridOnline,
    hospitalCapacityPct: gridOnline ? 100 : 58,
    totalPopulation: totalPop,
    rescuedPopulation: 0,
    casualties: 0,
    score: 0,
    vehicles,
    tasks,
    hazards,
    closedSegmentIds: [...scenario.initialClosedSegments],
    eventLog: [
      {
        tick: 0,
        type: 'SCENARIO_INIT',
        message: `${scenario.title} initialized on ${dataset.datasetId} (seed=${seed}).`,
      },
    ],
    commandHistory: [],
  };
}

export function dispatchBengaluruVehicle(
  state: BengaluruSimState,
  vehicleId: string,
  taskId: string,
  overrideRouteNodeIds?: string[],
): BengaluruSimState {
  if (state.status !== 'RUNNING') return state;
  const v = state.vehicles.find((x) => x.id === vehicleId);
  const t = state.tasks.find((x) => x.id === taskId);
  if (!v || !t || t.status !== 'PENDING' || state.resources < 10) return state;

  const closed = new Set(state.closedSegmentIds);
  const hazMap = new Map<string, number>();
  const route = findBengaluruRoute(v.currentNodeId, t.nodeId, {
    algorithm: 'ASTAR',
    closedSegmentIds: closed,
    hazardMultipliers: hazMap,
  });
  if (!route.reachable) return state;

  const nextVehicles = state.vehicles.map((item) =>
    item.id === vehicleId
      ? {
          ...item,
          targetNodeId: t.nodeId,
          assignedTaskId: t.id,
          routeNodeIds: overrideRouteNodeIds ?? route.nodeIds,
          routeSegmentIds: route.segmentIds,
          routeStepIndex: 0,
          status: 'EN_ROUTE' as const,
        }
      : item,
  );
  const nextTasks = state.tasks.map((item) =>
    item.id === taskId ? { ...item, status: 'ASSIGNED' as const } : item,
  );

  return {
    ...state,
    resources: state.resources - 10,
    vehicles: nextVehicles,
    tasks: nextTasks,
    eventLog: [
      {
        tick: state.tick,
        type: 'DISPATCH',
        message: `${v.label} dispatched to ${t.id} (${route.totalDistanceMeters}m via ${route.nodeIds.length} nodes).`,
      },
      ...state.eventLog.slice(0, 29),
    ],
    commandHistory: [
      ...state.commandHistory,
      { tick: state.tick, action: 'DISPATCH', payload: { vehicleId, taskId } },
    ],
  };
}

export function stepBengaluruSimulation(
  state: BengaluruSimState,
  dataset: BengaluruGeoDataset = BENGALURU_INDIRANAGAR_DATASET,
): BengaluruSimState {
  if (state.status !== 'RUNNING') return state;
  const nextTick = state.tick + 1;
  const nodeById = new Map(dataset.nodes.map((n) => [n.id, n]));
  const closed = new Set(state.closedSegmentIds);
  let rescuedDelta = 0;
  let casualtyDelta = 0;
  let gridOnline = state.powerGridOnline;
  const logs = [...state.eventLog];

  // Move vehicles along geographic route; dynamically reroute if a segment closed
  const nextTasks = [...state.tasks];
  const nextVehicles = state.vehicles.map((v) => {
    if (v.status !== 'EN_ROUTE' || !v.targetNodeId) return v;
    const nextSeg = v.routeSegmentIds[v.routeStepIndex];
    if (nextSeg && closed.has(nextSeg)) {
      const reroute = findBengaluruRoute(v.currentNodeId, v.targetNodeId, {
        algorithm: 'ASTAR',
        closedSegmentIds: closed,
      });
      if (reroute.reachable) {
        logs.unshift({
          tick: nextTick,
          type: 'REROUTE',
          message: `${v.label} dynamically rerouted around closed ${nextSeg}.`,
        });
        v = {
          ...v,
          routeNodeIds: reroute.nodeIds,
          routeSegmentIds: reroute.segmentIds,
          routeStepIndex: 0,
        };
      }
    }

    const nextIdx = Math.min(v.routeNodeIds.length - 1, v.routeStepIndex + 1);
    const nextNodeId = v.routeNodeIds[nextIdx] ?? v.currentNodeId;
    const coords = nodeById.get(nextNodeId) ?? { x: v.x, z: v.z, lon: v.lon, lat: v.lat };

    if (nextIdx >= v.routeNodeIds.length - 1 && v.assignedTaskId) {
      const tIdx = nextTasks.findIndex((t) => t.id === v.assignedTaskId);
      if (tIdx >= 0 && nextTasks[tIdx].status === 'ASSIGNED') {
        rescuedDelta += nextTasks[tIdx].populationCount;
        nextTasks[tIdx] = { ...nextTasks[tIdx], status: 'COMPLETED' };
        if (v.type === 'HAZMAT_UNIT' && !gridOnline) {
          gridOnline = true;
          logs.unshift({
            tick: nextTick,
            type: 'INFRASTRUCTURE_RESTORED',
            message: 'BESCOM substation stabilized; hospital capacity restored to 100%.',
          });
        }
        logs.unshift({
          tick: nextTick,
          type: 'TASK_COMPLETED',
          message: `${v.label} completed ${nextTasks[tIdx].id} (+${nextTasks[tIdx].populationCount} rescued).`,
        });
      }
      return {
        ...v,
        currentNodeId: nextNodeId,
        targetNodeId: null,
        assignedTaskId: null,
        routeNodeIds: [],
        routeSegmentIds: [],
        routeStepIndex: 0,
        status: 'IDLE' as const,
        x: coords.x,
        z: coords.z,
        lon: coords.lon,
        lat: coords.lat,
      };
    }

    return {
      ...v,
      currentNodeId: nextNodeId,
      routeStepIndex: nextIdx,
      x: coords.x,
      z: coords.z,
      lon: coords.lon,
      lat: coords.lat,
    };
  });

  // Check expired tasks
  for (let i = 0; i < nextTasks.length; i++) {
    const t = nextTasks[i];
    if ((t.status === 'PENDING' || t.status === 'ASSIGNED') && nextTick >= t.deadlineTick) {
      casualtyDelta += t.populationCount;
      nextTasks[i] = { ...t, status: 'EXPIRED' };
      logs.unshift({
        tick: nextTick,
        type: 'TASK_EXPIRED',
        message: `${t.id} deadline missed (${t.populationCount} simulated casualties).`,
      });
    }
  }

  const rescued = state.rescuedPopulation + rescuedDelta;
  const casualties = state.casualties + casualtyDelta;
  const pendingOrAssigned = nextTasks.some(
    (t) => t.status === 'PENDING' || t.status === 'ASSIGNED',
  );
  const status: BengaluruSimState['status'] = !pendingOrAssigned
    ? rescued >= casualties
      ? 'COMPLETED'
      : 'FAILED'
    : 'RUNNING';

  const score = Math.max(0, rescued * 100 - casualties * 60 + state.resources * 5);

  return {
    ...state,
    tick: nextTick,
    status,
    powerGridOnline: gridOnline,
    hospitalCapacityPct: gridOnline ? 100 : 58,
    rescuedPopulation: rescued,
    casualties,
    score,
    vehicles: nextVehicles,
    tasks: nextTasks,
    eventLog: logs.slice(0, 30),
  };
}

export function recommendBengaluruAction(state: BengaluruSimState): GeoAiRecommendation | null {
  const idle = state.vehicles.filter((v) => v.status === 'IDLE');
  const pending = state.tasks.filter((t) => t.status === 'PENDING');
  if (idle.length === 0 || pending.length === 0) return null;

  const closed = new Set(state.closedSegmentIds);
  let best: GeoAiRecommendation | null = null;

  for (const v of idle) {
    for (const t of pending) {
      const alts = generateAlternativeBengaluruRoutes(v.currentNodeId, t.nodeId, closed, new Map());
      if (alts.length === 0) continue;
      const dist = alts[0].route.totalDistanceMeters;
      const typeBonus = v.type === t.requiredVehicle ? 45 : 0;
      const urgencyScore = t.urgency * 80;
      const distPenalty = dist / 120;
      const score = Number((urgencyScore + typeBonus - distPenalty).toFixed(2));
      if (!best || score > best.score) {
        best = {
          modelId: 'heuristic-urgency-dispatch-v1',
          recommendationSource: 'HEURISTIC_RULE_ENGINE',
          compatibilityNote:
            '12-node neural RL policies are restricted to the Training Arena; Bengaluru uses verified heuristic + A* routing.',
          vehicleId: v.id,
          taskId: t.id,
          score,
          reason: `Urgency ${t.urgency} (${t.populationCount} pop), ${
            v.type === t.requiredVehicle ? 'exact vehicle match' : 'cross-type support'
          }, shortest A* route ${dist}m.`,
          alternatives: alts,
        };
      }
    }
  }
  return best;
}

export function evaluateCounterfactualBranch(
  state: BengaluruSimState,
  steps = 15,
): {
  currentTrajectoryRescued: number;
  aiRecommendedRescued: number;
  rewardDelta: number;
  summary: string;
} {
  let baseline = state;
  for (let i = 0; i < steps && baseline.status === 'RUNNING'; i++) {
    baseline = stepBengaluruSimulation(baseline);
  }
  let branch = state;
  for (let i = 0; i < steps && branch.status === 'RUNNING'; i++) {
    const rec = recommendBengaluruAction(branch);
    if (rec) branch = dispatchBengaluruVehicle(branch, rec.vehicleId, rec.taskId);
    branch = stepBengaluruSimulation(branch);
  }
  const delta = branch.score - baseline.score;
  return {
    currentTrajectoryRescued: baseline.rescuedPopulation,
    aiRecommendedRescued: branch.rescuedPopulation,
    rewardDelta: delta,
    summary: `Heuristic AI dispatch rescues ${branch.rescuedPopulation} vs ${baseline.rescuedPopulation} (score delta ${delta >= 0 ? '+' : ''}${delta}).`,
  };
}
