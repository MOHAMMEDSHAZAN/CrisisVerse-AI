export type ArenaOpponentType =
  'MASKABLE_PPO' | 'STRATEGIC_HEURISTIC' | 'GREEDY_RESCUE' | 'MASKED_RANDOM';

export const ARENA_SCORING_VERSION = '1.0.0';
export const ARENA_ENV_VERSION = '1.0.0';
export const ARENA_ACTION_SPACE_SIZE = 79;
export const ARENA_WAIT_INDEX = 78;

const ROAD_EDGES: ReadonlyArray<[number, number, number]> = [
  [0, 1, 10],
  [1, 2, 12],
  [2, 3, 10],
  [0, 4, 14],
  [1, 5, 11],
  [2, 6, 13],
  [3, 7, 12],
  [4, 5, 10],
  [5, 6, 12],
  [6, 7, 10],
  [4, 8, 13],
  [5, 9, 11],
  [6, 10, 12],
  [7, 11, 14],
  [8, 9, 10],
  [9, 10, 11],
  [10, 11, 10],
  [0, 5, 16],
  [5, 10, 16],
];

export interface ArenaVehicle {
  id: string;
  type: 'RESCUE_VEHICLE' | 'AMBULANCE' | 'FIRE_ENGINE' | 'POLICE_VEHICLE';
  nodeId: number;
  status: 'IDLE' | 'EN_ROUTE' | 'ON_TASK' | 'RETURNING';
  capacity: number;
  onboard: number;
  assignedTaskId: string | null;
  targetNodeId: number | null;
  targetFacilityId: string | null;
  travelSteps: number;
  fuel: number;
  supplies: number;
}

export interface ArenaTask {
  id: string;
  nodeId: number;
  peopleRemaining: number;
  priority: number;
  waitSteps: number;
  assignedVehicleId: string | null;
  completed: boolean;
}

export interface ArenaFacility {
  id: string;
  type: 'HOSPITAL' | 'SHELTER';
  nodeId: number;
  maxCapacity: number;
  occupied: number;
}

export interface ArenaState {
  scenarioId: string;
  difficulty: number;
  seed: number;
  step: number;
  maxSteps: number;
  vehicles: ArenaVehicle[];
  tasks: ArenaTask[];
  facilities: ArenaFacility[];
  totalPopulation: number;
  rescued: number;
  evacuated: number;
  casualties: number;
  completedTasks: number;
  invalidActions: number;
  budgetRemaining: number;
  terminated: boolean;
  truncated: boolean;
  reason: string;
}

export interface ArenaScore {
  total: number;
  evacuatedScore: number;
  rescuedScore: number;
  taskScore: number;
  casualtyPenalty: number;
  invalidPenalty: number;
  efficiencyBonus: number;
}

export interface ArenaDecisionRecord {
  step: number;
  actor: 'HUMAN' | 'AI';
  actionId: number;
  commandLabel: string;
  valid: boolean;
  usedFallback: boolean;
  modelStatus: string;
  inferenceMs: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shortestPathSteps(start: number, goal: number): number {
  if (start === goal) return 0;
  const dist = Array(12).fill(Infinity);
  const visited = Array(12).fill(false);
  dist[start] = 0;
  for (let i = 0; i < 12; i++) {
    let u = -1;
    for (let j = 0; j < 12; j++) {
      if (!visited[j] && (u === -1 || dist[j] < dist[u])) u = j;
    }
    if (u === -1 || dist[u] === Infinity) break;
    visited[u] = true;
    for (const [a, b, w] of ROAD_EDGES) {
      if (a === u && dist[u] + w < dist[b]) dist[b] = dist[u] + w;
      if (b === u && dist[u] + w < dist[a]) dist[a] = dist[u] + w;
    }
  }
  return Math.max(1, Math.ceil(dist[goal] / 12));
}

export function createArenaState(
  scenarioId: string,
  difficulty: number,
  seed: number,
  maxSteps = 45,
): ArenaState {
  const rng = mulberry32(seed);
  const vTypes: ArenaVehicle['type'][] = [
    'RESCUE_VEHICLE',
    'AMBULANCE',
    'FIRE_ENGINE',
    'POLICE_VEHICLE',
  ];
  const vehicleCount = Math.min(6, Math.max(3, 6 - Math.floor(difficulty / 2)));
  const taskCount = Math.min(7, 2 + difficulty);

  const vehicles: ArenaVehicle[] = Array.from({ length: vehicleCount }, (_, i) => ({
    id: `veh-${i + 1}`,
    type: vTypes[i % vTypes.length],
    nodeId: i % 4,
    status: 'IDLE',
    capacity: vTypes[i % vTypes.length] === 'RESCUE_VEHICLE' ? 4 : 3,
    onboard: 0,
    assignedTaskId: null,
    targetNodeId: null,
    targetFacilityId: null,
    travelSteps: 0,
    fuel: 1.0,
    supplies: 0,
  }));

  const tasks: ArenaTask[] = Array.from({ length: taskCount }, (_, i) => ({
    id: `task-${i + 1}`,
    nodeId: 1 + Math.floor(rng() * 10),
    peopleRemaining: 3 + Math.floor(rng() * (3 + difficulty)),
    priority: Number((0.45 + rng() * 0.52).toFixed(3)),
    waitSteps: 0,
    assignedVehicleId: null,
    completed: false,
  }));

  const facilities: ArenaFacility[] = [
    { id: 'hosp-1', type: 'HOSPITAL', nodeId: 0, maxCapacity: 35, occupied: 0 },
    { id: 'hosp-2', type: 'HOSPITAL', nodeId: 11, maxCapacity: 35, occupied: 0 },
    { id: 'shel-1', type: 'SHELTER', nodeId: 3, maxCapacity: 45, occupied: 0 },
    { id: 'shel-2', type: 'SHELTER', nodeId: 8, maxCapacity: 45, occupied: 0 },
  ];

  const totalPopulation = tasks.reduce((s, t) => s + t.peopleRemaining, 0);
  const resScale = Math.max(0.55, 1.25 - 0.14 * difficulty);

  return {
    scenarioId,
    difficulty,
    seed,
    step: 0,
    maxSteps,
    vehicles,
    tasks,
    facilities,
    totalPopulation,
    rescued: 0,
    evacuated: 0,
    casualties: 0,
    completedTasks: 0,
    invalidActions: 0,
    budgetRemaining: Number((100 * resScale).toFixed(2)),
    terminated: false,
    truncated: false,
    reason: 'IN_PROGRESS',
  };
}

export function computeArenaActionMask(state: ArenaState): boolean[] {
  const mask = Array(ARENA_ACTION_SPACE_SIZE).fill(false) as boolean[];
  for (let v = 0; v < state.vehicles.length; v++) {
    const veh = state.vehicles[v];
    if (veh.status === 'IDLE' && veh.onboard < veh.capacity && veh.fuel > 0.05) {
      for (let t = 0; t < state.tasks.length; t++) {
        const task = state.tasks[t];
        if (!task.completed && task.peopleRemaining > 0 && task.assignedVehicleId === null) {
          mask[v * 8 + t] = true;
        }
      }
    }
    if (veh.onboard > 0 && (veh.status === 'IDLE' || veh.status === 'RETURNING')) {
      for (let f = 0; f < state.facilities.length; f++) {
        const fac = state.facilities[f];
        if (fac.occupied < fac.maxCapacity) {
          mask[48 + v * 4 + f] = true;
        }
      }
    }
    if (veh.supplies < 3 && state.budgetRemaining >= 4) {
      mask[72 + v] = true;
    }
  }
  mask[ARENA_WAIT_INDEX] = true;
  return mask;
}

export function formatArenaAction(actionId: number): string {
  if (actionId === ARENA_WAIT_INDEX) return 'WAIT';
  if (actionId < 48) {
    return `DISPATCH veh-${Math.floor(actionId / 8) + 1} -> task-${(actionId % 8) + 1}`;
  }
  if (actionId < 72) {
    const off = actionId - 48;
    return `EVACUATE veh-${Math.floor(off / 4) + 1} -> fac-${(off % 4) + 1}`;
  }
  return `ALLOCATE_SUPPLIES veh-${actionId - 72 + 1}`;
}

export function buildArenaObservationDict(state: ArenaState): Record<string, unknown> {
  const disasterMap: Record<string, number> = {
    'operation-rising-waters': 0,
    'faultline-protocol': 0.25,
    'ember-cascade': 0.5,
    'blackout-protocol': 0.75,
    'chain-reaction': 1.0,
  };
  const pop = Math.max(1, state.totalPopulation);
  const waiting = state.tasks.reduce((s, t) => s + t.peopleRemaining, 0);
  const vehicles = Array.from({ length: 6 }, (_, i) => {
    const v = state.vehicles[i];
    if (!v) return [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const statusMap = { IDLE: 0, EN_ROUTE: 0.25, ON_TASK: 0.5, RETURNING: 0.75 };
    return [
      0.5,
      v.nodeId / 11,
      statusMap[v.status],
      v.capacity / 10,
      v.onboard / v.capacity,
      v.assignedTaskId ? 1 : 0,
      Math.min(1, v.travelSteps / 10),
      v.fuel,
      v.supplies / 3,
    ];
  });
  const tasks = Array.from({ length: 8 }, (_, i) => {
    const t = state.tasks[i];
    if (!t) return [0, 0, 0, 0, 0, 0];
    return [
      t.nodeId / 11,
      Math.min(1, t.peopleRemaining / 30),
      t.priority,
      Math.min(1, t.waitSteps / state.maxSteps),
      t.assignedVehicleId ? 1 : 0,
      t.completed ? 1 : 0,
    ];
  });
  const hazards = Array.from({ length: 6 }, (_, i) =>
    i < state.difficulty ? [((i + 2) % 10) / 11, 0.65, 1, 0] : [0, 0, 0, 0],
  );
  return {
    disaster: [
      disasterMap[state.scenarioId] ?? 0,
      0.6,
      state.step / state.maxSteps,
      0.5,
      0.2,
      0.2,
      Math.min(1, state.difficulty / 6),
      Math.max(0, state.maxSteps - state.step) / state.maxSteps,
    ],
    population: [
      waiting / pop,
      state.rescued / pop,
      state.evacuated / pop,
      state.casualties / pop,
      0.7,
    ],
    vehicles,
    vehicle_mask: Array.from({ length: 6 }, (_, i) => (i < state.vehicles.length ? 1 : 0)),
    tasks,
    task_mask: Array.from({ length: 8 }, (_, i) => (i < state.tasks.length ? 1 : 0)),
    hazards,
    hazard_mask: Array.from({ length: 6 }, (_, i) => (i < state.difficulty ? 1 : 0)),
    infrastructure: [1, 0, 1, 1, 1],
    operational: [
      0.7,
      0.7,
      0.7,
      1,
      Math.min(1, state.budgetRemaining / 120),
      state.tasks.filter((t) => !t.completed).length / 8,
      state.completedTasks / Math.max(1, state.tasks.length),
    ],
  };
}

export function stepArenaState(state: ArenaState, actionId: number): ArenaState {
  if (state.terminated || state.truncated) return state;
  const next: ArenaState = structuredClone(state);
  next.step += 1;

  const mask = computeArenaActionMask(next);
  if (actionId < 0 || actionId >= ARENA_ACTION_SPACE_SIZE || !mask[actionId]) {
    next.invalidActions += 1;
  } else if (actionId < 48) {
    const vIdx = Math.floor(actionId / 8);
    const tIdx = actionId % 8;
    const veh = next.vehicles[vIdx];
    const task = next.tasks[tIdx];
    const steps = shortestPathSteps(veh.nodeId, task.nodeId);
    veh.assignedTaskId = task.id;
    veh.targetNodeId = task.nodeId;
    veh.travelSteps = steps;
    veh.status = steps === 0 ? 'ON_TASK' : 'EN_ROUTE';
    task.assignedVehicleId = veh.id;
  } else if (actionId < 72) {
    const off = actionId - 48;
    const vIdx = Math.floor(off / 4);
    const fIdx = off % 4;
    const veh = next.vehicles[vIdx];
    const fac = next.facilities[fIdx];
    const steps = shortestPathSteps(veh.nodeId, fac.nodeId);
    veh.targetFacilityId = fac.id;
    veh.targetNodeId = fac.nodeId;
    veh.travelSteps = steps;
    veh.status = steps === 0 ? 'RETURNING' : 'EN_ROUTE';
  } else if (actionId < 78) {
    const veh = next.vehicles[actionId - 72];
    veh.supplies += 1;
    next.budgetRemaining = Math.max(0, Number((next.budgetRemaining - 4).toFixed(2)));
  }

  for (const veh of next.vehicles) {
    if (veh.status === 'EN_ROUTE') {
      veh.fuel = Math.max(0, Number((veh.fuel - 0.02).toFixed(3)));
      if (veh.travelSteps > 0) veh.travelSteps -= 1;
      if (veh.travelSteps <= 0 && veh.targetNodeId !== null) {
        veh.nodeId = veh.targetNodeId;
        veh.status = veh.targetFacilityId ? 'RETURNING' : 'ON_TASK';
      }
    }
    if (veh.status === 'ON_TASK' && veh.assignedTaskId) {
      const task = next.tasks.find((t) => t.id === veh.assignedTaskId);
      if (!task || task.completed || task.peopleRemaining <= 0) {
        veh.assignedTaskId = null;
        veh.status = veh.onboard > 0 ? 'RETURNING' : 'IDLE';
      } else {
        const batch = Math.min(
          veh.capacity - veh.onboard,
          task.peopleRemaining,
          2 + (veh.supplies > 0 ? 1 : 0),
        );
        if (batch > 0) {
          if (veh.supplies > 0) veh.supplies -= 1;
          task.peopleRemaining -= batch;
          veh.onboard += batch;
          next.rescued += batch;
        }
        if (task.peopleRemaining === 0) {
          task.completed = true;
          task.assignedVehicleId = null;
          next.completedTasks += 1;
          veh.assignedTaskId = null;
          veh.status = veh.onboard > 0 ? 'RETURNING' : 'IDLE';
        } else if (veh.onboard >= veh.capacity) {
          task.assignedVehicleId = null;
          veh.assignedTaskId = null;
          veh.status = 'RETURNING';
        }
      }
    }
    if (veh.status === 'RETURNING' && veh.targetFacilityId) {
      const fac = next.facilities.find((f) => f.id === veh.targetFacilityId);
      if (fac && veh.nodeId === fac.nodeId && veh.onboard > 0) {
        const drop = Math.min(veh.onboard, fac.maxCapacity - fac.occupied);
        fac.occupied += drop;
        veh.onboard -= drop;
        next.evacuated += drop;
        veh.targetFacilityId = null;
        veh.targetNodeId = null;
        veh.status = 'IDLE';
      }
    }
  }

  for (const task of next.tasks) {
    if (!task.completed && task.peopleRemaining > 0) {
      task.waitSteps += 1;
      if (next.difficulty >= 3 && task.waitSteps >= 18 && task.waitSteps % 8 === 0) {
        task.peopleRemaining -= 1;
        next.casualties += 1;
        if (task.peopleRemaining === 0) task.completed = true;
      }
    }
  }

  const waiting = next.tasks.reduce((s, t) => s + t.peopleRemaining, 0);
  const onboard = next.vehicles.reduce((s, v) => s + v.onboard, 0);
  if (waiting === 0 && onboard === 0) {
    next.terminated = true;
    next.reason = 'MISSION_COMPLETED';
  } else if (next.casualties >= Math.max(1, Math.floor(next.totalPopulation * 0.45))) {
    next.terminated = true;
    next.reason = 'CASUALTY_THRESHOLD_EXCEEDED';
  } else if (next.step >= next.maxSteps) {
    next.truncated = true;
    next.reason = 'HORIZON_REACHED';
  }
  return next;
}

export function selectHeuristicArenaAction(
  state: ArenaState,
  strategy: Exclude<ArenaOpponentType, 'MASKABLE_PPO'>,
): number {
  const mask = computeArenaActionMask(state);
  const valid = mask.map((ok, i) => (ok ? i : -1)).filter((i) => i >= 0);
  if (strategy === 'MASKED_RANDOM') {
    const rng = mulberry32(state.seed + state.step * 31);
    return valid[Math.floor(rng() * valid.length)] ?? ARENA_WAIT_INDEX;
  }
  // Prefer evacuating onboard civilians, then dispatching IDLE units to highest-priority/people tasks
  for (const idx of valid) {
    if (idx >= 48 && idx < 72) return idx;
  }
  let bestIdx = ARENA_WAIT_INDEX;
  let bestScore = -1;
  for (const idx of valid) {
    if (idx < 48) {
      const t = state.tasks[idx % 8];
      const score =
        strategy === 'STRATEGIC_HEURISTIC'
          ? t.priority * 10 + t.peopleRemaining
          : t.peopleRemaining;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
  }
  return bestIdx;
}

export function computeArenaScore(state: ArenaState): ArenaScore {
  const evacuatedScore = state.evacuated * 50;
  const rescuedScore = state.rescued * 20;
  const taskScore = state.completedTasks * 40;
  const casualtyPenalty = state.casualties * 120;
  const invalidPenalty = state.invalidActions * 30;
  const efficiencyBonus = Math.round(state.budgetRemaining * 2);
  const total = Math.max(
    0,
    evacuatedScore + rescuedScore + taskScore + efficiencyBonus - casualtyPenalty - invalidPenalty,
  );
  return {
    total,
    evacuatedScore,
    rescuedScore,
    taskScore,
    casualtyPenalty,
    invalidPenalty,
    efficiencyBonus,
  };
}
