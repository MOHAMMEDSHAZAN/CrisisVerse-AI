import { compareAllocations } from "../allocation/resourceAllocator";
import { generateExplainableGuidance } from "../allocation/tacticalAdvisor";
import { scheduleEmergencyTasks } from "../allocation/taskScheduler";
import { ButterflyEffectGraph } from "../causal/butterflyEffectEngine";
import { generateBengaluruInspiredCity } from "../city/cityGenerator";
import {
  applyEarthquakeShock,
  updateEarthquakeHazard,
} from "../disaster/earthquakeSystem";
import { updateFireSystem } from "../disaster/fireSystem";
import { updateFloodSystem } from "../disaster/floodSystem";
import {
  createInfrastructureNetwork,
  updateInfrastructureSystem,
} from "../disaster/infrastructureSystem";
import { findNearestRoadNode, findShortestPath } from "../routing/roadRouter";
import {
  type MissionBundle,
  createMissionBundle,
} from "../scenarios/campaignMissions";
import { CheckpointManager } from "../temporal/checkpointManager";
import { computeSimulationChecksum } from "../temporal/checksum";
import type { ISimulationEngine } from "../contracts/services";
import type { FireCell, InfrastructureNode } from "../types/disaster";
import {
  REPLAY_FORMAT_VERSION,
  SIMULATION_ENGINE_VERSION,
  type MissionRecording,
  type SimulationCommand,
  type SimulationCommandPayload,
  type SimulationCommandType,
  type SimulationSnapshot,
} from "../types/temporal";
import type {
  Coordinates3D,
  DisasterScenario,
  GameState,
  ScoreBreakdown,
  ShelterNode,
  SimulationEvent,
  SimulationPhase,
} from "../types/domain";
import { SeededRandom } from "../utils/prng";

function cloneState<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function moveTowards(
  current: Coordinates3D,
  target: Coordinates3D,
  maxDistance: number,
): { position: Coordinates3D; arrived: boolean } {
  const dx = target.x - current.x;
  const dz = target.z - current.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= maxDistance || dist < 0.05) {
    return {
      position: { x: target.x, y: current.y, z: target.z },
      arrived: true,
    };
  }
  const ratio = maxDistance / dist;
  return {
    position: {
      x: Number((current.x + dx * ratio).toFixed(3)),
      y: current.y,
      z: Number((current.z + dz * ratio).toFixed(3)),
    },
    arrived: false,
  };
}

export function calculateScoreBreakdown(state: GameState): ScoreBreakdown {
  const rescued = state.metrics.populationEvacuated;
  const sheltered = state.civilians
    ? state.civilians
        .filter((c) => c.status === "SHELTERED")
        .reduce((sum, c) => sum + c.count, 0)
    : rescued;
  const civiliansRescuedScore = rescued * 50;
  const civiliansShelteredScore = sheltered * 30;
  const responseTimeScore = Math.max(
    0,
    Math.round(
      1000 - state.metrics.elapsedSeconds * 2 - state.metrics.casualties * 200,
    ),
  );
  const fuelAvg =
    state.units.reduce((sum, u) => sum + u.fuelPercent, 0) /
    Math.max(1, state.units.length);
  const resourceEfficiencyScore = Math.round(fuelAvg * 5);
  const completedObjectives = state.objectives.filter(
    (o) => o.completed,
  ).length;
  const objectiveBonusScore = completedObjectives * 500;

  const totalScore =
    civiliansRescuedScore +
    civiliansShelteredScore +
    responseTimeScore +
    resourceEfficiencyScore +
    objectiveBonusScore;

  let grade: ScoreBreakdown["grade"] = "D";
  if (state.phase === "COMPLETED") {
    if (totalScore >= 5000 && state.metrics.casualties === 0) grade = "S";
    else if (totalScore >= 4000) grade = "A";
    else if (totalScore >= 3000) grade = "B";
    else grade = "C";
  }

  return {
    civiliansRescuedScore,
    civiliansShelteredScore,
    responseTimeScore,
    resourceEfficiencyScore,
    objectiveBonusScore,
    totalScore,
    grade,
  };
}

export class LocalSimulationEngine implements ISimulationEngine {
  private scenario!: DisasterScenario;
  private state!: GameState;
  private causalGraph = new ButterflyEffectGraph();
  private rng = new SeededRandom(20261224);
  private checkpointManager = new CheckpointManager(60);
  private commandLog: SimulationCommand[] = [];
  private cmdSeq = 1;
  private readonly checkpointIntervalTicks = 20;
  private manualPriorityBoosts: Record<string, number> = {};
  private rootCausalEventId: string | undefined;
  private aftershockTriggered = false;
  private eventSeq = 1;

  constructor() {
    const bundle = createMissionBundle("operation-rising-waters");
    this.initializeFromBundle(bundle);
  }

  initialize(scenario: DisasterScenario): GameState {
    const bundle = createMissionBundle(
      scenario.id,
      scenario.floodIntensity ?? 1.0,
    );
    const merged: MissionBundle = {
      ...bundle,
      scenario: {
        ...bundle.scenario,
        ...scenario,
        units:
          scenario.units.length > 0
            ? cloneState(scenario.units)
            : bundle.scenario.units,
        shelters:
          scenario.shelters.length > 0
            ? cloneState(scenario.shelters)
            : bundle.scenario.shelters,
      },
    };
    return this.initializeFromBundle(merged);
  }

  initializeFromBundle(bundle: MissionBundle): GameState {
    this.scenario = cloneState(bundle.scenario);
    this.rng = new SeededRandom(bundle.scenario.seed ?? 20261224);
    this.causalGraph = new ButterflyEffectGraph();
    this.manualPriorityBoosts = {};
    this.aftershockTriggered = false;
    this.eventSeq = 1;

    const rootEv = this.causalGraph.recordEvent({
      timestampSec: 0,
      category: "DISASTER_ONSET",
      description: `${bundle.scenario.title} (${bundle.scenario.disasterType}) initiated in ${bundle.scenario.regionName}.`,
      entityIds: [bundle.scenario.id],
      parentEventIds: [],
      stateChanges: [`${bundle.initialTasks.length} emergency tasks generated`],
      severity: "CRITICAL",
      origin: "SIMULATION",
    });
    this.rootCausalEventId = rootEv.id;

    this.state = {
      scenarioId: bundle.scenario.id,
      missionCode: bundle.scenario.missionCode,
      difficulty: bundle.scenario.difficulty,
      scenarioTitle: bundle.scenario.title,
      disasterType: bundle.scenario.disasterType,
      phase: "BRIEFING",
      tickCount: 0,
      timeScale: 1,
      seed: bundle.scenario.seed,
      floodIntensity: bundle.scenario.floodIntensity ?? 1.0,
      timeLimitSeconds: bundle.scenario.timeLimitSeconds ?? 360,
      failureReason: null,
      metrics: {
        elapsedSeconds: 0,
        populationAtRisk: bundle.scenario.initialPopulationAtRisk,
        populationEvacuated: 0,
        casualties: 0,
        responseTimeAvgSec: 0,
        resourceUtilizationPercent: 0,
        readinessScore: 100,
      },
      hazards: cloneState(bundle.scenario.initialHazards),
      units: cloneState(bundle.scenario.units),
      shelters: cloneState(bundle.scenario.shelters),
      routes: [],
      recommendations: [],
      objectives: cloneState(bundle.scenario.objectives),
      selectedEntityId: null,
      city: cloneState(bundle.city),
      civilians: cloneState(bundle.initialCivilians),
      tasks: cloneState(bundle.initialTasks),
      fires: cloneState(bundle.initialFires),
      infrastructure: cloneState(bundle.initialInfrastructure),
      causalEvents: this.causalGraph.getAllEvents(),
      events: [
        {
          id: `evt-${this.eventSeq++}`,
          timestampSec: 0,
          level: "INFO",
          message: `Mission initialized: ${bundle.scenario.title}. ${bundle.initialTasks.length} tasks awaiting dispatch.`,
        },
      ],
      resources: {
        medicalKits: 14,
        rescueBoats: 4,
        fuelReserves: 400,
        emergencyPowerUnits: 3,
        fireSuppressantFoam: 10,
      },
    };

    this.refreshAnalytics();
    this.checkpointManager.clear();
    this.commandLog = [];
    this.cmdSeq = 1;
    this.checkpointManager.createSnapshot(
      this.state,
      this.rng.getState(),
      0,
      "Initial State (T+0.0s)",
      true,
    );
    return this.getState();
  }

  loadState(savedState: GameState, scenario: DisasterScenario): GameState {
    this.scenario = cloneState(scenario);
    this.state = cloneState(savedState);
    if (!this.state.city) {
      this.state.city = generateBengaluruInspiredCity(
        scenario.seed ?? 20261224,
      );
    }
    if (!this.state.infrastructure) {
      this.state.infrastructure = createInfrastructureNetwork(this.state.city);
    }
    this.causalGraph = new ButterflyEffectGraph(savedState.causalEvents ?? []);
    this.rootCausalEventId = this.causalGraph.getAllEvents()[0]?.id;
    this.eventSeq = (savedState.events?.length ?? 0) + 1;
    this.refreshAnalytics();
    return this.getState();
  }

  overrideTaskPriority(taskId: string, boost: number): GameState {
    this.manualPriorityBoosts[taskId] = boost;
    const task = this.state.tasks?.find((t) => t.id === taskId);
    this.causalGraph.recordEvent({
      timestampSec: this.state.metrics.elapsedSeconds,
      category: "PLAYER_OVERRIDE",
      description: `Player manually adjusted priority for "${task?.title ?? taskId}" (${boost >= 0 ? "+" : ""}${boost}).`,
      entityIds: [taskId],
      parentEventIds: this.rootCausalEventId ? [this.rootCausalEventId] : [],
      stateChanges: [`Priority boost set to ${boost}`],
      severity: "INFO",
      origin: "PLAYER",
    });
    this.refreshAnalytics();
    return this.getState();
  }

  private refreshAnalytics(): void {
    const { breakdowns } = scheduleEmergencyTasks(
      this.state,
      this.manualPriorityBoosts,
    );
    this.state.priorityBreakdowns = breakdowns;
    this.state.allocationComparison = compareAllocations(this.state);
    this.state.recommendations = generateExplainableGuidance(this.state);
    this.state.scoreBreakdown = calculateScoreBreakdown(this.state);
    this.state.causalEvents = [...this.causalGraph.getAllEvents()];
  }

  step(deltaSeconds: number): GameState {
    if (this.state.phase !== "ACTIVE" || !this.state.city) {
      return this.getState();
    }

    const dt = Math.max(0, deltaSeconds) * this.state.timeScale;
    const nextTick = this.state.tickCount + 1;
    const elapsed = Number((this.state.metrics.elapsedSeconds + dt).toFixed(2));
    const newEvents: SimulationEvent[] = [];

    let city = this.state.city;
    let hazards = this.state.hazards;
    let shelters = cloneState(this.state.shelters);
    let fires: FireCell[] = cloneState(this.state.fires ?? []);
    let infrastructure: InfrastructureNode[] = cloneState(
      this.state.infrastructure ?? [],
    );
    const civilians = cloneState(this.state.civilians ?? []);
    const tasks = cloneState(this.state.tasks ?? []);
    const resources = cloneState(
      this.state.resources ?? {
        medicalKits: 14,
        rescueBoats: 4,
        fuelReserves: 400,
        emergencyPowerUnits: 3,
        fireSuppressantFoam: 10,
      },
    );

    // 1. Flood Progression
    if (hazards.some((h) => h.type === "FLOOD")) {
      const floodResult = updateFloodSystem(
        hazards,
        city,
        dt,
        this.state.floodIntensity ?? 1.0,
        elapsed,
        this.eventSeq,
      );
      this.eventSeq += floodResult.events.length;
      newEvents.push(...floodResult.events);
      hazards = floodResult.hazards;
      city = floodResult.city;

      if (floodResult.newlyBlockedEdgeIds.length > 0) {
        this.causalGraph.recordEvent({
          timestampSec: elapsed,
          category: "ROAD_CLOSURE",
          description: `Rising floodwater closed ${floodResult.newlyBlockedEdgeIds.length} road segment(s).`,
          entityIds: floodResult.newlyBlockedEdgeIds,
          parentEventIds: this.rootCausalEventId
            ? [this.rootCausalEventId]
            : [],
          stateChanges: floodResult.newlyBlockedEdgeIds.map(
            (id) => `${id} blocked=true`,
          ),
          severity: "WARNING",
          origin: "SIMULATION",
        });
      }
    }

    // 2. Earthquake & Simplified Aftershock
    if (hazards.some((h) => h.type === "EARTHQUAKE")) {
      hazards = updateEarthquakeHazard(hazards, dt);
      if (!this.aftershockTriggered && elapsed >= 45) {
        this.aftershockTriggered = true;
        const shock = applyEarthquakeShock(
          city,
          { x: 5, y: 0, z: 5 },
          0.55 * (this.scenario.earthquakeSeverity ?? 1.0),
          this.rng,
          elapsed,
          this.rootCausalEventId,
        );
        city = shock.city;
        for (const ce of shock.causalEvents) {
          this.causalGraph.recordEvent(ce);
        }
        newEvents.push({
          id: `evt-${this.eventSeq++}`,
          timestampSec: elapsed,
          level: "WARNING",
          message: `Aftershock recorded! ${shock.damagedBuildingIds.length} structures affected.`,
        });
      }
    }

    // 3. Urban Fire Spread
    if (fires.length > 0) {
      const fireResult = updateFireSystem(
        fires,
        city,
        dt,
        elapsed,
        this.scenario.fireIntensity ?? 1.0,
        this.rootCausalEventId,
      );
      fires = fireResult.fires;
      city = fireResult.city;
      for (const ce of fireResult.causalEvents) {
        this.causalGraph.recordEvent(ce);
      }
      for (const ignited of fireResult.newlyIgnitedBuildings) {
        const b = city.buildings.find((x) => x.id === ignited.buildingId);
        const taskId = `task-fire-${ignited.buildingId}`;
        if (!tasks.some((t) => t.id === taskId)) {
          tasks.push({
            id: taskId,
            title: `Suppress Fire: ${b?.name ?? ignited.buildingId}`,
            description:
              "Fire spread to adjacent structure! Requires FIRE_TRUCK.",
            type: "FIRE_SUPPRESSION",
            priority: "CRITICAL",
            targetPosition: { ...ignited.fireCell.position },
            targetRoadNodeId: ignited.fireCell.roadNodeId,
            civilianGroupId: null,
            assignedUnitId: null,
            progressPercent: 0,
            completed: false,
            blocked: false,
            createdAtSec: elapsed,
          });
          newEvents.push({
            id: `evt-${this.eventSeq++}`,
            timestampSec: elapsed,
            level: "CRITICAL",
            message: `Fire spread to ${b?.name ?? ignited.buildingId}!`,
          });
        }
      }
    }

    // 4. Infrastructure Dependencies
    if (infrastructure.length > 0) {
      const infraResult = updateInfrastructureSystem(
        infrastructure,
        city,
        shelters,
        elapsed,
        this.rootCausalEventId,
      );
      infrastructure = infraResult.infrastructure;
      city = infraResult.city;
      shelters = infraResult.shelters;
      for (const ce of infraResult.causalEvents) {
        this.causalGraph.recordEvent(ce);
      }
    }

    // 5. Civilians Wait Time & Health Decay
    let casualtiesDelta = 0;
    for (const civ of civilians) {
      if (civ.status === "STRANDED" || civ.status === "INJURED") {
        civ.waitTimeSeconds = Number((civ.waitTimeSeconds + dt).toFixed(1));
        const decayRate = civ.status === "INJURED" ? 0.35 : 0.1;
        civ.healthPercent = Math.max(
          0,
          Number((civ.healthPercent - decayRate * dt).toFixed(1)),
        );
        if (civ.healthPercent <= 0 && civ.count > 0) {
          civ.count = Math.max(0, civ.count - 1);
          casualtiesDelta += 1;
          civ.healthPercent = 35;
          newEvents.push({
            id: `evt-${this.eventSeq++}`,
            timestampSec: elapsed,
            level: "CRITICAL",
            message: `1 simulated casualty reported at ${civ.label}.`,
          });
          this.causalGraph.recordEvent({
            timestampSec: elapsed,
            category: "CASUALTY",
            description: `Delayed rescue resulted in 1 simulated casualty at ${civ.label}.`,
            entityIds: [civ.id],
            parentEventIds: this.rootCausalEventId
              ? [this.rootCausalEventId]
              : [],
            stateChanges: [`${civ.label} count -> ${civ.count}`],
            severity: "CRITICAL",
            origin: "SIMULATION",
          });
        }
      }
    }

    // 6. Emergency Units Movement & Task Execution
    const units = this.state.units.map((unit) => {
      const u = cloneState(unit);
      if (u.status === "UNAVAILABLE" || u.status === "IDLE") return u;
      if (u.status === "ASSIGNED") u.status = "TRAVELLING";

      if (
        u.status === "TRAVELLING" ||
        u.status === "TRANSPORTING" ||
        u.status === "RETURNING"
      ) {
        const waypoints = u.routeWaypoints ?? [];
        if (waypoints.length === 0) {
          if (u.status === "TRAVELLING") {
            u.status = "RESCUING";
            u.taskProgressPercent = 0;
          } else if (u.status === "TRANSPORTING") {
            const shelter = shelters.find((s) => s.id === u.targetShelterId);
            if (shelter && u.onboardCount > 0) {
              const delivered = u.onboardCount;
              shelter.occupied = Math.min(
                shelter.capacity,
                shelter.occupied + delivered,
              );
              this.state.metrics.populationEvacuated += delivered;
              this.state.metrics.populationAtRisk = Math.max(
                0,
                this.state.metrics.populationAtRisk - delivered,
              );

              const task = tasks.find((t) => t.id === u.assignedTargetId);
              if (task) {
                const civ = civilians.find(
                  (c) => c.id === task.civilianGroupId,
                );
                if (civ && civ.count === 0) {
                  civ.status = "SHELTERED";
                  civ.shelterId = shelter.id;
                  task.completed = true;
                  task.progressPercent = 100;
                } else if (civ) {
                  task.assignedUnitId = null;
                }
              }

              newEvents.push({
                id: `evt-${this.eventSeq++}`,
                timestampSec: elapsed,
                level: "SUCCESS",
                message: `${u.callsign} delivered ${delivered} civilians to ${shelter.name}.`,
              });
              this.causalGraph.recordEvent({
                timestampSec: elapsed,
                category: "RESCUE_COMPLETED",
                description: `${u.callsign} safely sheltered ${delivered} civilians at ${shelter.name}.`,
                entityIds: [u.id, shelter.id],
                parentEventIds: this.rootCausalEventId
                  ? [this.rootCausalEventId]
                  : [],
                stateChanges: [`Evacuated +${delivered}`],
                severity: "SUCCESS",
                origin: "PLAYER",
              });
            }
            u.onboardCount = 0;
            u.status = "IDLE";
            u.available = true;
            u.currentTask = null;
            u.assignedTargetId = null;
            u.targetPosition = null;
            u.targetShelterId = null;
            u.taskProgressPercent = 0;
          } else {
            u.status = "IDLE";
            u.available = true;
          }
          return u;
        }

        // Dynamic mid-transit rerouting if next road edge became blocked
        if (u.routeNodeIds && u.routeNodeIds.length >= 2) {
          const fromId = u.routeNodeIds[0];
          const toId = u.routeNodeIds[1];
          const edge = Object.values(city.roadGraph.edges).find(
            (e) =>
              (e.fromNodeId === fromId && e.toNodeId === toId) ||
              (e.fromNodeId === toId && e.toNodeId === fromId),
          );
          if (edge?.blocked) {
            const destNodeId = u.routeNodeIds[u.routeNodeIds.length - 1];
            const reroute = findShortestPath(
              city.roadGraph,
              fromId,
              destNodeId,
            );
            if (reroute.reachable) {
              u.routeNodeIds = reroute.nodeIds;
              u.routeWaypoints = reroute.waypoints;
              newEvents.push({
                id: `evt-${this.eventSeq++}`,
                timestampSec: elapsed,
                level: "WARNING",
                message: `${u.callsign} rerouted around blocked road.`,
              });
              this.causalGraph.recordEvent({
                timestampSec: elapsed,
                category: "ROUTE_REROUTED",
                description: `${u.callsign} recalculated route around blocked edge ${edge.id}.`,
                entityIds: [u.id, edge.id],
                parentEventIds: this.rootCausalEventId
                  ? [this.rootCausalEventId]
                  : [],
                stateChanges: [`New route length: ${reroute.totalDistance}m`],
                severity: "WARNING",
                origin: "SIMULATION",
              });
            } else {
              const task = tasks.find((t) => t.id === u.assignedTargetId);
              if (task) {
                task.assignedUnitId = null;
                task.blocked = true;
              }
              u.status = "IDLE";
              u.available = true;
              u.routeWaypoints = [];
              u.routeNodeIds = [];
              u.assignedTargetId = null;
              u.currentTask = null;
              return u;
            }
          }
        }

        const stepDist = (u.speed ?? 6.5) * dt;
        const { position, arrived } = moveTowards(
          u.position,
          waypoints[0],
          stepDist,
        );
        u.position = position;
        u.fuelPercent = Math.max(
          0,
          Number((u.fuelPercent - 0.14 * dt).toFixed(2)),
        );

        if (u.fuelPercent <= 0) {
          u.status = "UNAVAILABLE";
          u.available = false;
          return u;
        }

        if (arrived) {
          waypoints.shift();
          u.routeWaypoints = waypoints;
          if (u.routeNodeIds && u.routeNodeIds.length > 0) {
            u.currentRoadNodeId = u.routeNodeIds.shift();
          }
        }
        return u;
      }

      if (u.status === "RESCUING") {
        u.taskProgressPercent = Math.min(
          100,
          (u.taskProgressPercent ?? 0) + 45 * dt,
        );
        const task = tasks.find((t) => t.id === u.assignedTargetId);
        if (task) task.progressPercent = Math.round(u.taskProgressPercent);

        if (u.taskProgressPercent >= 100) {
          if (task?.type === "FIRE_SUPPRESSION") {
            const fire = fires.find(
              (f) => !f.extinguished && f.roadNodeId === task.targetRoadNodeId,
            );
            if (fire) {
              fire.extinguished = true;
              fire.intensity = 0;
              const b = city.buildings.find((x) => x.id === fire.buildingId);
              if (b) b.onFire = false;
            }
            if ((resources.fireSuppressantFoam ?? 0) > 0) {
              resources.fireSuppressantFoam =
                (resources.fireSuppressantFoam ?? 1) - 1;
            }
            task.completed = true;
            task.progressPercent = 100;
            u.status = "IDLE";
            u.available = true;
            u.currentTask = null;
            u.assignedTargetId = null;
            u.targetPosition = null;

            newEvents.push({
              id: `evt-${this.eventSeq++}`,
              timestampSec: elapsed,
              level: "SUCCESS",
              message: `${u.callsign} extinguished fire (${task.title}).`,
            });
            this.causalGraph.recordEvent({
              timestampSec: elapsed,
              category: "FIRE_SUPPRESSED",
              description: `${u.callsign} suppressed ${task.title}.`,
              entityIds: [u.id, task.id],
              parentEventIds: this.rootCausalEventId
                ? [this.rootCausalEventId]
                : [],
              stateChanges: ["Fire extinguished=true"],
              severity: "SUCCESS",
              origin: "PLAYER",
            });
            return u;
          }

          if (task?.type === "RESTORE_POWER") {
            const sub = infrastructure.find(
              (n) => n.category === "POWER_SUBSTATION" && n.status !== "ONLINE",
            );
            if (sub) {
              sub.status = "ONLINE";
              sub.damageLevel = 0;
              sub.capacityMultiplier = 1;
              sub.restorationProgress = 100;
            }
            task.completed = true;
            task.progressPercent = 100;
            u.status = "IDLE";
            u.available = true;
            u.currentTask = null;
            u.assignedTargetId = null;
            u.targetPosition = null;

            newEvents.push({
              id: `evt-${this.eventSeq++}`,
              timestampSec: elapsed,
              level: "SUCCESS",
              message: `${u.callsign} restored substation power!`,
            });
            this.causalGraph.recordEvent({
              timestampSec: elapsed,
              category: "INFRASTRUCTURE_RESTORED",
              description: `${u.callsign} restored ${sub?.name ?? "power substation"}.`,
              entityIds: [u.id, sub?.id ?? task.id],
              parentEventIds: this.rootCausalEventId
                ? [this.rootCausalEventId]
                : [],
              stateChanges: [
                "Substation ONLINE; dependent facilities restored",
              ],
              severity: "SUCCESS",
              origin: "PLAYER",
            });
            return u;
          }

          // Civilian pickup & transport
          const civ = task
            ? civilians.find((c) => c.id === task.civilianGroupId)
            : undefined;
          let pickedUp = 0;
          if (civ && civ.count > 0) {
            pickedUp = Math.min(u.capacity, civ.count);
            civ.count -= pickedUp;
            if (civ.count === 0) civ.status = "RESCUED";
            if (civ.status === "INJURED" && resources.medicalKits > 0) {
              resources.medicalKits -= 1;
            }
          }

          u.onboardCount = pickedUp;
          const bestShelter = findBestReachableShelter(
            u.currentRoadNodeId ?? "N_0_0",
            shelters,
            city,
            civ?.status === "INJURED",
          );

          if (bestShelter) {
            u.status = "TRANSPORTING";
            u.targetShelterId = bestShelter.shelter.id;
            u.targetPosition = { ...bestShelter.shelter.position };
            u.routeNodeIds = bestShelter.nodeIds;
            u.routeWaypoints = bestShelter.waypoints;
            u.currentTask = `Transporting ${pickedUp} civilians to ${bestShelter.shelter.name}`;
          } else {
            u.status = "IDLE";
            u.available = true;
          }
        }
      }
      return u;
    });

    // 7. Objectives & Win/Loss
    const totalCasualties = this.state.metrics.casualties + casualtiesDelta;
    const activeCount = units.filter(
      (u) => u.status !== "IDLE" && u.status !== "UNAVAILABLE",
    ).length;
    const utilization = Math.round(
      (activeCount / Math.max(1, units.length)) * 100,
    );

    const allCiviliansSheltered =
      civilians.length === 0 ||
      civilians.every((c) => c.status === "SHELTERED" && c.count === 0);
    const allFiresExtinguished =
      fires.length === 0 || fires.every((f) => f.extinguished);
    const allSubstationsOnline = infrastructure
      .filter((n) => n.category === "POWER_SUBSTATION")
      .every((n) => n.status === "ONLINE");

    const objectives = this.state.objectives.map((obj) => {
      if (obj.id === "obj-rescue-all") {
        return {
          ...obj,
          currentValue: this.state.metrics.populationEvacuated,
          completed: allCiviliansSheltered,
        };
      }
      if (obj.id === "obj-contain-fires") {
        return {
          ...obj,
          currentValue: fires.filter((f) => f.extinguished).length,
          completed: allFiresExtinguished,
        };
      }
      if (obj.id === "obj-restore-power") {
        return {
          ...obj,
          currentValue: allSubstationsOnline ? 1 : 0,
          completed: allSubstationsOnline,
        };
      }
      if (obj.id === "obj-low-casualties") {
        return {
          ...obj,
          currentValue: totalCasualties,
          completed: totalCasualties < (obj.targetValue ?? 5),
        };
      }
      return obj;
    });

    let nextPhase: SimulationPhase = this.state.phase;
    let failureReason = this.state.failureReason ?? null;

    if (allCiviliansSheltered && allFiresExtinguished && allSubstationsOnline) {
      nextPhase = "COMPLETED";
      newEvents.push({
        id: `evt-${this.eventSeq++}`,
        timestampSec: elapsed,
        level: "SUCCESS",
        message: "Mission Accomplished! All objectives completed.",
      });
      this.causalGraph.recordEvent({
        timestampSec: elapsed,
        category: "MISSION_OUTCOME",
        description: "All mission objectives satisfied.",
        entityIds: [this.scenario.id],
        parentEventIds: this.rootCausalEventId ? [this.rootCausalEventId] : [],
        stateChanges: ["Phase -> COMPLETED"],
        severity: "SUCCESS",
        origin: "SIMULATION",
      });
    } else if (elapsed >= (this.state.timeLimitSeconds ?? 360)) {
      nextPhase = "FAILED";
      failureReason =
        "Simulated mission time limit expired before all objectives were completed.";
    } else if (totalCasualties >= 5) {
      nextPhase = "FAILED";
      failureReason = "Simulated casualty threshold (5) exceeded.";
    }

    this.state = {
      ...this.state,
      phase: nextPhase,
      failureReason,
      tickCount: nextTick,
      city,
      hazards,
      units,
      shelters,
      civilians,
      tasks,
      fires,
      infrastructure,
      resources,
      objectives,
      events: [...newEvents, ...(this.state.events ?? [])].slice(0, 40),
      metrics: {
        ...this.state.metrics,
        elapsedSeconds: elapsed,
        casualties: totalCasualties,
        resourceUtilizationPercent: utilization,
      },
    };

    this.refreshAnalytics();
    if (
      nextTick % this.checkpointIntervalTicks === 0 ||
      nextPhase === "COMPLETED" ||
      nextPhase === "FAILED"
    ) {
      this.checkpointManager.createSnapshot(
        this.state,
        this.rng.getState(),
        this.commandLog.length,
      );
    }
    return this.getState();
  }

  dispatchUnit(
    unitId: string,
    target: Coordinates3D,
    targetEntityId?: string,
  ): GameState {
    if (!this.state.city) return this.getState();

    const unitIdx = this.state.units.findIndex((u) => u.id === unitId);
    if (unitIdx === -1) return this.getState();

    const unit = cloneState(this.state.units[unitIdx]);
    if (unit.status === "UNAVAILABLE" || unit.fuelPercent <= 0)
      return this.getState();

    const tasks = cloneState(this.state.tasks ?? []);
    let matchedTask = tasks.find(
      (t) =>
        !t.completed &&
        (t.id === targetEntityId || t.civilianGroupId === targetEntityId),
    );
    if (!matchedTask) {
      matchedTask = tasks.find(
        (t) =>
          !t.completed &&
          Math.hypot(
            t.targetPosition.x - target.x,
            t.targetPosition.z - target.z,
          ) < 4.5,
      );
    }

    if (
      matchedTask?.type === "FIRE_SUPPRESSION" &&
      unit.type !== "FIRE_TRUCK"
    ) {
      const evt: SimulationEvent = {
        id: `evt-${this.eventSeq++}`,
        timestampSec: this.state.metrics.elapsedSeconds,
        level: "WARNING",
        message: `${unit.callsign} cannot suppress fires. Dispatch a FIRE_TRUCK.`,
      };
      this.state = {
        ...this.state,
        events: [evt, ...(this.state.events ?? [])].slice(0, 40),
      };
      return this.getState();
    }

    const startNodeId =
      unit.currentRoadNodeId ??
      findNearestRoadNode(this.state.city.roadGraph, unit.position)?.id ??
      "N_0_0";

    const endNode = matchedTask
      ? this.state.city.roadGraph.nodes[matchedTask.targetRoadNodeId]
      : findNearestRoadNode(this.state.city.roadGraph, target);

    if (!endNode) return this.getState();

    const route = findShortestPath(
      this.state.city.roadGraph,
      startNodeId,
      endNode.id,
    );
    if (!route.reachable) {
      const evt: SimulationEvent = {
        id: `evt-${this.eventSeq++}`,
        timestampSec: this.state.metrics.elapsedSeconds,
        level: "WARNING",
        message: `Cannot dispatch ${unit.callsign}: target road ${endNode.id} is unreachable.`,
      };
      this.state = {
        ...this.state,
        events: [evt, ...(this.state.events ?? [])].slice(0, 40),
      };
      return this.getState();
    }

    for (const t of tasks) {
      if (t.assignedUnitId === unit.id && !t.completed) t.assignedUnitId = null;
    }

    if (matchedTask) {
      matchedTask.assignedUnitId = unit.id;
      matchedTask.blocked = false;
    }

    unit.status = "TRAVELLING";
    unit.available = false;
    unit.targetPosition = { ...endNode.position };
    unit.assignedTargetId = matchedTask
      ? matchedTask.id
      : (targetEntityId ?? null);
    unit.currentTask = matchedTask
      ? matchedTask.title
      : `Moving to ${endNode.id}`;
    unit.routeNodeIds = route.nodeIds;
    unit.routeWaypoints = route.waypoints;
    unit.taskProgressPercent = 0;

    const units = [...this.state.units];
    units[unitIdx] = unit;

    this.causalGraph.recordEvent({
      timestampSec: this.state.metrics.elapsedSeconds,
      category: "PLAYER_DISPATCH",
      description: `Player dispatched ${unit.callsign} (${route.totalDistance.toFixed(0)}m) → ${unit.currentTask}.`,
      entityIds: [unit.id, ...(matchedTask ? [matchedTask.id] : [])],
      parentEventIds: this.rootCausalEventId ? [this.rootCausalEventId] : [],
      stateChanges: [`${unit.callsign} status -> TRAVELLING`],
      severity: "INFO",
      origin: "PLAYER",
    });

    const evt: SimulationEvent = {
      id: `evt-${this.eventSeq++}`,
      timestampSec: this.state.metrics.elapsedSeconds,
      level: "INFO",
      message: `${unit.callsign} dispatched (${route.totalDistance.toFixed(0)}m) → ${unit.currentTask}.`,
    };

    this.state = {
      ...this.state,
      units,
      tasks,
      events: [evt, ...(this.state.events ?? [])].slice(0, 40),
    };
    this.refreshAnalytics();
    return this.getState();
  }

  cancelUnitTask(unitId: string): GameState {
    const unitIdx = this.state.units.findIndex((u) => u.id === unitId);
    if (unitIdx === -1) return this.getState();

    const unit = cloneState(this.state.units[unitIdx]);
    if (unit.onboardCount > 0) return this.getState();

    const tasks = cloneState(this.state.tasks ?? []);
    for (const t of tasks) {
      if (t.assignedUnitId === unit.id && !t.completed) t.assignedUnitId = null;
    }

    unit.status = "IDLE";
    unit.available = true;
    unit.targetPosition = null;
    unit.assignedTargetId = null;
    unit.currentTask = null;
    unit.routeNodeIds = [];
    unit.routeWaypoints = [];
    unit.taskProgressPercent = 0;

    const units = [...this.state.units];
    units[unitIdx] = unit;

    const cancelEvt: SimulationEvent = {
      id: `evt-${this.eventSeq++}`,
      timestampSec: this.state.metrics.elapsedSeconds,
      level: "INFO",
      message: `${unit.callsign} task cancelled; unit is now IDLE.`,
    };

    this.state = {
      ...this.state,
      units,
      tasks,
      events: [cancelEvt, ...(this.state.events ?? [])].slice(0, 40),
    };
    this.refreshAnalytics();
    return this.getState();
  }

  setTimeScale(scale: number): GameState {
    this.state = {
      ...this.state,
      timeScale: Math.max(0.5, Math.min(4, scale)),
    };
    return this.getState();
  }

  pause(): GameState {
    if (this.state.phase === "ACTIVE")
      this.state = { ...this.state, phase: "PAUSED" };
    return this.getState();
  }

  resume(): GameState {
    if (this.state.phase === "BRIEFING" || this.state.phase === "PAUSED") {
      this.state = { ...this.state, phase: "ACTIVE" };
    }
    return this.getState();
  }

  reset(): GameState {
    return this.initialize(this.scenario);
  }

  getState(): GameState {
    return this.state;
  }

  getChecksum(): string {
    return computeSimulationChecksum(this.state);
  }

  getCommandLog(): SimulationCommand[] {
    return this.commandLog;
  }

  getCheckpoints(): SimulationSnapshot[] {
    return this.checkpointManager.getSnapshots();
  }

  createManualCheckpoint(label?: string): SimulationSnapshot {
    return this.checkpointManager.createSnapshot(
      this.state,
      this.rng.getState(),
      this.commandLog.length,
      label,
      true,
    );
  }

  restoreCheckpoint(
    snapshot: SimulationSnapshot,
    keepFutureCheckpoints = false,
  ): GameState {
    this.state = cloneState(snapshot.state);
    this.rng.setState(snapshot.prngState);
    this.causalGraph = new ButterflyEffectGraph(this.state.causalEvents ?? []);
    this.rootCausalEventId = this.causalGraph.getAllEvents()[0]?.id;
    this.eventSeq = (this.state.events?.length ?? 0) + 1;
    this.commandLog = this.commandLog.slice(0, snapshot.commandLogLength);
    if (!keepFutureCheckpoints) {
      const kept = this.checkpointManager
        .getSnapshots()
        .filter((s) => s.tick <= snapshot.tick);
      this.checkpointManager.setSnapshots(kept.length > 0 ? kept : [snapshot]);
    }
    this.refreshAnalytics();
    return this.getState();
  }

  executeCommand(
    type: SimulationCommandType,
    payload: SimulationCommandPayload,
    actorId = "human-player",
  ): { command: SimulationCommand; state: GameState } {
    const order = this.cmdSeq++;
    const cmdId = `cmd-${order}`;
    let valid = true;
    let validationMessage: string | undefined;

    if (type === "DISPATCH_UNIT") {
      if (!payload.unitId || !payload.target) {
        valid = false;
        validationMessage = "Missing unitId or target coordinates.";
      } else {
        const beforeEvents = this.state.events?.length ?? 0;
        const unitBefore = this.state.units.find(
          (u) => u.id === payload.unitId,
        );
        this.dispatchUnit(
          payload.unitId,
          payload.target,
          payload.targetEntityId,
        );
        const unitAfter = this.state.units.find((u) => u.id === payload.unitId);
        if (
          !unitBefore ||
          (unitBefore.status === "IDLE" &&
            unitAfter?.status === "IDLE" &&
            (this.state.events?.length ?? 0) > beforeEvents)
        ) {
          valid = false;
          validationMessage =
            this.state.events?.[0]?.message ?? "Dispatch rejected.";
        }
      }
    } else if (type === "CANCEL_TASK") {
      if (!payload.unitId) {
        valid = false;
        validationMessage = "Missing unitId.";
      } else {
        this.cancelUnitTask(payload.unitId);
      }
    } else if (type === "OVERRIDE_PRIORITY") {
      if (!payload.taskId || typeof payload.boost !== "number") {
        valid = false;
        validationMessage = "Missing taskId or boost.";
      } else {
        this.overrideTaskPriority(payload.taskId, payload.boost);
      }
    } else if (type === "SET_TIME_SCALE") {
      if (typeof payload.scale !== "number") {
        valid = false;
        validationMessage = "Missing scale.";
      } else {
        this.setTimeScale(payload.scale);
      }
    } else if (
      type === "APPLY_ALLOCATION" ||
      type === "ACCEPT_RECOMMENDATION"
    ) {
      if (payload.unitId && payload.target) {
        this.dispatchUnit(
          payload.unitId,
          payload.target,
          payload.targetEntityId,
        );
      } else {
        valid = false;
        validationMessage = "Missing allocation target.";
      }
    }

    const command: SimulationCommand = {
      id: cmdId,
      tick: this.state.tickCount,
      timestampSec: this.state.metrics.elapsedSeconds,
      type,
      payload: cloneState(payload),
      actorId,
      executionOrder: order,
      valid,
      validationMessage,
    };
    this.commandLog.push(command);
    return { command, state: this.getState() };
  }

  exportRecording(recordingId?: string): MissionRecording {
    const snapshots = this.checkpointManager.getSnapshots();
    const initialSnapshot =
      snapshots[0] ??
      this.checkpointManager.createSnapshot(
        this.state,
        this.rng.getState(),
        0,
        "Initial",
        true,
      );

    return {
      version: REPLAY_FORMAT_VERSION,
      recordingId:
        recordingId ?? `rec-${this.scenario.id}-${this.scenario.seed ?? 0}`,
      missionId: this.scenario.id,
      missionTitle: this.scenario.title,
      seed: this.scenario.seed ?? 20261224,
      engineVersion: SIMULATION_ENGINE_VERSION,
      initialSnapshot: cloneState(initialSnapshot),
      commands: cloneState(this.commandLog),
      checkpoints: cloneState(snapshots),
      finalMetrics: cloneState(this.state.metrics),
      finalScore: this.state.scoreBreakdown
        ? cloneState(this.state.scoreBreakdown)
        : undefined,
      createdAtIso: new Date().toISOString(),
    };
  }
}

function findBestReachableShelter(
  startNodeId: string,
  shelters: ShelterNode[],
  city: NonNullable<GameState["city"]>,
  preferHospital: boolean,
) {
  const candidates = [...shelters]
    .filter((s) => s.occupied < s.capacity && s.roadNodeId)
    .sort((a, b) => {
      if (preferHospital) {
        if (a.kind === "HOSPITAL" && b.kind !== "HOSPITAL") return -1;
        if (b.kind === "HOSPITAL" && a.kind !== "HOSPITAL") return 1;
      }
      return 0;
    });

  let best: {
    shelter: ShelterNode;
    nodeIds: string[];
    waypoints: Coordinates3D[];
    dist: number;
  } | null = null;

  for (const shelter of candidates) {
    if (!shelter.roadNodeId) continue;
    const route = findShortestPath(
      city.roadGraph,
      startNodeId,
      shelter.roadNodeId,
    );
    if (route.reachable && (!best || route.totalDistance < best.dist)) {
      best = {
        shelter,
        nodeIds: route.nodeIds,
        waypoints: route.waypoints,
        dist: route.totalDistance,
      };
      if (preferHospital && shelter.kind === "HOSPITAL") break;
    }
  }
  return best;
}
