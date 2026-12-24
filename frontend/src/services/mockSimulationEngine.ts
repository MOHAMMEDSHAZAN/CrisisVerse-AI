import type { Coordinates3D, DisasterScenario, GameState, ISimulationEngine } from '@sim/index';

export const DEFAULT_SCENARIO: DisasterScenario = {
  id: 'coastal-flood-01',
  title: 'Metro Harbor Surge',
  description:
    'Rapid coastal storm surge threatening low-lying transit corridors. Coordinate evacuation and emergency units.',
  disasterType: 'FLOOD',
  regionName: 'Harbor District',
  geoCenter: { lat: 37.7749, lng: -122.4194 },
  gridSizeMeters: 1000,
  initialPopulationAtRisk: 12400,
  initialHazards: [
    {
      id: 'haz-flood-1',
      label: 'Primary Storm Surge',
      type: 'FLOOD',
      center: { x: -6, y: 0, z: -4 },
      geoCenter: { lat: 37.776, lng: -122.421 },
      radiusMeters: 180,
      intensity: 0.72,
      spreadRate: 1.5,
      severity: 'HIGH',
    },
    {
      id: 'haz-flood-2',
      label: 'Canal Overflow',
      type: 'FLOOD',
      center: { x: 5, y: 0, z: 6 },
      geoCenter: { lat: 37.772, lng: -122.416 },
      radiusMeters: 110,
      intensity: 0.48,
      spreadRate: 0.9,
      severity: 'MODERATE',
    },
  ],
  shelters: [
    {
      id: 'shl-north',
      name: 'North Civic Dome',
      position: { x: 8, y: 0, z: -8 },
      geoPosition: { lat: 37.78, lng: -122.414 },
      capacity: 6000,
      occupied: 1450,
      powerOnline: true,
      medicalSupplyPercent: 92,
    },
    {
      id: 'shl-west',
      name: 'Highland Academy',
      position: { x: -9, y: 0, z: 7 },
      geoPosition: { lat: 37.771, lng: -122.426 },
      capacity: 4500,
      occupied: 980,
      powerOnline: true,
      medicalSupplyPercent: 85,
    },
  ],
  units: [
    {
      id: 'unit-res-1',
      callsign: 'RESCUE-01',
      type: 'RESCUE_TEAM',
      status: 'IDLE',
      position: { x: 2, y: 0, z: -2 },
      targetPosition: null,
      assignedTargetId: null,
      fuelPercent: 96,
      capacity: 40,
      onboardCount: 0,
    },
    {
      id: 'unit-amb-1',
      callsign: 'MEDEVAC-04',
      type: 'AMBULANCE',
      status: 'DISPATCHED',
      position: { x: -2, y: 0, z: 3 },
      targetPosition: { x: -6, y: 0, z: -4 },
      assignedTargetId: 'haz-flood-1',
      fuelPercent: 88,
      capacity: 12,
      onboardCount: 4,
    },
    {
      id: 'unit-drn-1',
      callsign: 'RECON-UAV-2',
      type: 'DRONE',
      status: 'ACTIVE',
      position: { x: 0, y: 2.5, z: 0 },
      targetPosition: null,
      assignedTargetId: null,
      fuelPercent: 79,
      capacity: 0,
      onboardCount: 0,
    },
  ],
  objectives: [
    {
      id: 'obj-1',
      description: 'Evacuate at least 75% of at-risk harbor residents',
      completed: false,
    },
    {
      id: 'obj-2',
      description: 'Maintain shelter power & medical reserves above 70%',
      completed: true,
    },
  ],
};

function createInitialState(scenario: DisasterScenario): GameState {
  return {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    disasterType: scenario.disasterType,
    phase: 'BRIEFING',
    tickCount: 0,
    timeScale: 1,
    metrics: {
      elapsedSeconds: 0,
      populationAtRisk: scenario.initialPopulationAtRisk,
      populationEvacuated: 2430,
      casualties: 0,
      responseTimeAvgSec: 142,
      resourceUtilizationPercent: 54,
      readinessScore: 84,
    },
    hazards: scenario.initialHazards.map((h) => ({ ...h, center: { ...h.center } })),
    units: scenario.units.map((u) => ({
      ...u,
      position: { ...u.position },
      targetPosition: u.targetPosition ? { ...u.targetPosition } : null,
    })),
    shelters: scenario.shelters.map((s) => ({ ...s, position: { ...s.position } })),
    routes: [
      {
        id: 'route-1',
        fromZoneId: 'haz-flood-1',
        toShelterId: 'shl-north',
        waypoints: [
          { x: -6, y: 0.1, z: -4 },
          { x: 0, y: 0.1, z: -6 },
          { x: 8, y: 0.1, z: -8 },
        ],
        congestionLevel: 0.42,
        blocked: false,
      },
    ],
    recommendations: [
      {
        id: 'ai-rec-1',
        title: 'Pre-position RESCUE-01 at Harbor Sector A',
        rationale: 'Surge velocity indicates road corridor B-12 may flood within 8 minutes.',
        priority: 'HIGH',
        confidence: 0.91,
        projectedLivesSaved: 320,
        suggestedUnitId: 'unit-res-1',
        suggestedTarget: { x: -4, y: 0, z: -3 },
      },
    ],
    objectives: scenario.objectives.map((o) => ({ ...o })),
    selectedEntityId: null,
  };
}

export class MockSimulationEngine implements ISimulationEngine {
  private scenario: DisasterScenario = DEFAULT_SCENARIO;
  private state: GameState = createInitialState(DEFAULT_SCENARIO);

  initialize(scenario: DisasterScenario): GameState {
    this.scenario = scenario;
    this.state = createInitialState(scenario);
    return this.getState();
  }

  step(deltaSeconds: number): GameState {
    if (this.state.phase !== 'ACTIVE') {
      return this.getState();
    }

    const dt = Math.max(0, deltaSeconds) * this.state.timeScale;
    const nextTick = this.state.tickCount + 1;
    const elapsed = this.state.metrics.elapsedSeconds + dt;

    const hazards = this.state.hazards.map((hazard) => {
      const nextRadius = Math.min(360, hazard.radiusMeters + hazard.spreadRate * dt * 0.25);
      const nextIntensity = Math.min(1, hazard.intensity + 0.002 * dt);
      return {
        ...hazard,
        radiusMeters: Number(nextRadius.toFixed(2)),
        intensity: Number(nextIntensity.toFixed(3)),
      };
    });

    const evacuatedDelta = Math.round(dt * 18);
    const nextEvacuated = Math.min(
      this.scenario.initialPopulationAtRisk,
      this.state.metrics.populationEvacuated + evacuatedDelta,
    );
    const nextAtRisk = Math.max(0, this.scenario.initialPopulationAtRisk - nextEvacuated);

    this.state = {
      ...this.state,
      tickCount: nextTick,
      metrics: {
        ...this.state.metrics,
        elapsedSeconds: Number(elapsed.toFixed(1)),
        populationEvacuated: nextEvacuated,
        populationAtRisk: nextAtRisk,
      },
      hazards,
    };

    return this.getState();
  }

  dispatchUnit(unitId: string, target: Coordinates3D, targetEntityId?: string): GameState {
    this.state = {
      ...this.state,
      units: this.state.units.map((unit) =>
        unit.id === unitId
          ? {
              ...unit,
              status: 'DISPATCHED',
              targetPosition: { ...target },
              assignedTargetId: targetEntityId ?? null,
            }
          : unit,
      ),
    };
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
    this.state = { ...this.state, phase: 'PAUSED' };
    return this.getState();
  }

  resume(): GameState {
    this.state = { ...this.state, phase: 'ACTIVE' };
    return this.getState();
  }

  reset(): GameState {
    this.state = createInitialState(this.scenario);
    return this.getState();
  }

  getState(): GameState {
    return this.state;
  }
}
