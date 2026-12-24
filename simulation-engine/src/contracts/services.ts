import type {
  AIRecommendation,
  Coordinates3D,
  DisasterScenario,
  GameState,
} from "../types/domain";

export interface ISimulationEngine {
  initialize(scenario: DisasterScenario): GameState;
  step(deltaSeconds: number): GameState;
  dispatchUnit(
    unitId: string,
    target: Coordinates3D,
    targetEntityId?: string,
  ): GameState;
  cancelUnitTask?(unitId: string): GameState;
  setTimeScale(scale: number): GameState;
  pause(): GameState;
  resume(): GameState;
  reset(): GameState;
  getState(): GameState;
  loadState?(savedState: GameState, scenario: DisasterScenario): GameState;
}

export interface IAIAdvisorClient {
  requestRecommendations(state: GameState): Promise<AIRecommendation[]>;
}

export interface IScenarioRepository {
  listScenarios(): Promise<DisasterScenario[]>;
  getScenarioById(id: string): Promise<DisasterScenario | null>;
}
