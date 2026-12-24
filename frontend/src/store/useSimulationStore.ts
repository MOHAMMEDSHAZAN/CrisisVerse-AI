import {
  type AgentStrategy,
  CAMPAIGN_MISSIONS,
  type Coordinates3D,
  type DifficultyMode,
  type DisasterScenario,
  type GameState,
  IsolatedAgentMatchRunner,
  LocalSimulationEngine,
  type MissionRecording,
  OPERATION_RISING_WATERS_SEED,
  type SandboxConfig,
  type SimulationSnapshot,
  computeAdaptiveDifficulty,
  createMissionBundle,
  createSandboxMissionBundle,
} from '@sim/index';
import { create } from 'zustand';
import { audioManager } from '@/services/audioManager';
import {
  type PlayerProgressionState,
  loadProgression,
  recordMissionStats,
  saveProgression,
  unlockAchievement,
} from '@/services/progressionManager';
import {
  type CampaignProgressMap,
  hasValidSavedGame,
  loadCampaignProgress,
  loadSavedGameState,
  recordMissionCompletion,
  saveGameState,
} from '@/services/saveManager';
import { saveMissionRecording } from '@/services/temporalStorage';

export type CameraPreset = 'ISOMETRIC' | 'TOP_DOWN' | 'RESET' | 'FOCUS';

export type TutorialAction =
  'CAMERA_MOVED' | 'BUILDING_SELECTED' | 'UNIT_SELECTED' | 'TASK_ASSIGNED' | 'SPEED_CHANGED';

export const TUTORIAL_STEPS = [
  {
    id: 'cam',
    title: '1. Navigate the 3D City',
    instruction: 'Drag with mouse, scroll to zoom, or use WASD / Arrow keys to pan the camera.',
    requiredAction: 'CAMERA_MOVED' as TutorialAction,
  },
  {
    id: 'bld',
    title: '2. Inspect City Infrastructure',
    instruction: 'Click any building or shelter in the 3D city to view its status and capacity.',
    requiredAction: 'BUILDING_SELECTED' as TutorialAction,
  },
  {
    id: 'unit',
    title: '3. Select an Emergency Unit',
    instruction: 'Click an emergency vehicle in the 3D city or on the bottom command bar.',
    requiredAction: 'UNIT_SELECTED' as TutorialAction,
  },
  {
    id: 'assign',
    title: '4. Assign a Rescue Task',
    instruction:
      'Click "Assign Task" (or click a stranded civilian marker / alert) to dispatch the unit.',
    requiredAction: 'TASK_ASSIGNED' as TutorialAction,
  },
  {
    id: 'speed',
    title: '5. Control Simulation Speed',
    instruction: 'Toggle Pause or switch between 1x, 2x, and 4x simulation speed in the top bar.',
    requiredAction: 'SPEED_CHANGED' as TutorialAction,
  },
] as const;

const engine = new LocalSimulationEngine();
let agentRunner: IsolatedAgentMatchRunner | null = null;

interface SimulationStore {
  gameState: GameState;
  selectedUnitId: string | null;
  assignMode: boolean;
  cameraPreset: CameraPreset;
  cameraRequestNonce: number;
  tutorialActive: boolean;
  tutorialStepIndex: number;
  hasSaveAvailable: boolean;
  campaignProgress: CampaignProgressMap;
  progression: PlayerProgressionState;
  statusBanner: string | null;

  // Temporal & Replay state
  checkpoints: SimulationSnapshot[];
  lastRecording: MissionRecording | null;
  viewingHistoricalLabel: string | null;

  // Human vs AI Championship state
  competitiveMode: boolean;
  opponentStrategy: AgentStrategy | null;
  agentState: GameState | null;
  agentRecording: MissionRecording | null;

  // Phase 5F Server-backed mission session state
  activeServerSessionId: string | null;
  activeServerSeed: number | null;
  serverSubmissionStatus: string | null;
  setActiveServerSession: (sessionId: string | null, seed: number | null) => void;
  setServerSubmissionStatus: (status: string | null) => void;

  startNewMission: (options?: {
    missionId?: string;
    seed?: number;
    floodIntensity?: number;
    withTutorial?: boolean;
  }) => void;
  startChampionshipMatch: (missionId: string, strategy: AgentStrategy, intensity?: number) => void;
  startSandboxMission: (config: Partial<SandboxConfig>) => void;
  continueSavedMission: () => boolean;
  restartMission: () => void;
  saveMission: () => boolean;
  tick: (deltaSeconds: number) => void;
  startOrResume: () => void;
  pause: () => void;
  setTimeScale: (scale: number) => void;
  selectEntity: (entityId: string | null, kind?: 'BUILDING' | 'UNIT' | 'HAZARD') => void;
  selectUnit: (unitId: string | null) => void;
  setAssignMode: (active: boolean) => void;
  dispatchUnit: (unitId: string, target: Coordinates3D, targetEntityId?: string) => void;
  cancelUnitTask: (unitId: string) => void;
  overrideTaskPriority: (taskId: string, boost: number) => void;
  applyAllocationPlan: (strategy: 'GREEDY' | 'HUNGARIAN') => void;
  createManualCheckpoint: (label?: string) => void;
  restoreHistoricalCheckpoint: (snapshotId: string) => boolean;
  setDifficultyMode: (mode: DifficultyMode) => void;
  awardAchievement: (id: string, dedupKey?: string) => void;
  requestCameraPreset: (preset: CameraPreset) => void;
  notifyCameraMoved: () => void;
  skipTutorial: () => void;
  restartTutorial: () => void;
  clearBanner: () => void;
  refreshSaveAvailability: () => void;
}

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  gameState: engine.getState(),
  selectedUnitId: null,
  assignMode: false,
  cameraPreset: 'ISOMETRIC',
  cameraRequestNonce: 0,
  tutorialActive: false,
  tutorialStepIndex: 0,
  hasSaveAvailable: hasValidSavedGame(),
  campaignProgress: loadCampaignProgress(),
  progression: loadProgression(),
  statusBanner: null,

  checkpoints: engine.getCheckpoints(),
  lastRecording: null,
  viewingHistoricalLabel: null,

  competitiveMode: false,
  opponentStrategy: null,
  agentState: null,
  agentRecording: null,

  activeServerSessionId: null,
  activeServerSeed: null,
  serverSubmissionStatus: null,
  setActiveServerSession: (sessionId, seed) =>
    set({ activeServerSessionId: sessionId, activeServerSeed: seed, serverSubmissionStatus: null }),
  setServerSubmissionStatus: (status) => set({ serverSubmissionStatus: status }),

  startNewMission: (options) => {
    const missionId = options?.missionId ?? 'operation-rising-waters';
    const prog = get().progression;
    const adj = computeAdaptiveDifficulty(prog.difficultyMode, prog.stats);
    const baseIntensity = options?.floodIntensity ?? 1.0;
    const effectiveIntensity = Number((baseIntensity * adj.severityMultiplier).toFixed(2));

    const bundle = createMissionBundle(missionId, effectiveIntensity);
    if (bundle.scenario.timeLimitSeconds) {
      bundle.scenario.timeLimitSeconds = Math.round(
        bundle.scenario.timeLimitSeconds * adj.timeLimitMultiplier,
      );
    }

    agentRunner = null;
    engine.initializeFromBundle(bundle);
    const activeState = engine.resume();
    audioManager.playClick();
    set({
      gameState: activeState,
      checkpoints: [...engine.getCheckpoints()],
      selectedUnitId: null,
      assignMode: false,
      competitiveMode: false,
      opponentStrategy: null,
      agentState: null,
      agentRecording: null,
      viewingHistoricalLabel: null,
      cameraPreset: 'RESET',
      cameraRequestNonce: get().cameraRequestNonce + 1,
      tutorialActive: Boolean(options?.withTutorial),
      tutorialStepIndex: 0,
      statusBanner: prog.difficultyMode === 'ADAPTIVE' ? adj.explanation : null,
    });
  },

  startChampionshipMatch: (missionId, strategy, intensity = 1.0) => {
    const bundle = createMissionBundle(missionId, intensity);
    const seed = bundle.scenario.seed ?? OPERATION_RISING_WATERS_SEED;
    engine.initializeFromBundle(bundle);
    const activeState = engine.resume();

    // Isolated opponent runner with identical mission, seed, and intensity
    agentRunner = new IsolatedAgentMatchRunner(strategy, missionId, seed, intensity, 4);
    audioManager.playClick();

    set({
      gameState: activeState,
      checkpoints: [...engine.getCheckpoints()],
      selectedUnitId: null,
      assignMode: false,
      competitiveMode: true,
      opponentStrategy: strategy,
      agentState: agentRunner.getState(),
      agentRecording: null,
      viewingHistoricalLabel: null,
      tutorialActive: false,
      cameraPreset: 'RESET',
      cameraRequestNonce: get().cameraRequestNonce + 1,
      statusBanner: `Human vs ${strategy} Championship started (identical seed ${seed}).`,
    });
  },

  startSandboxMission: (config) => {
    const bundle = createSandboxMissionBundle(config);
    agentRunner = null;
    engine.initializeFromBundle(bundle);
    const activeState = engine.resume();
    audioManager.playClick();
    set({
      gameState: activeState,
      checkpoints: [...engine.getCheckpoints()],
      selectedUnitId: null,
      assignMode: false,
      competitiveMode: false,
      opponentStrategy: null,
      agentState: null,
      viewingHistoricalLabel: null,
      cameraPreset: 'RESET',
      cameraRequestNonce: get().cameraRequestNonce + 1,
      tutorialActive: false,
      statusBanner: `Launched Sandbox: ${bundle.scenario.title}`,
    });
  },

  continueSavedMission: () => {
    const res = loadSavedGameState();
    if (!res.ok || !res.payload) {
      set({
        hasSaveAvailable: false,
        statusBanner: res.error ?? 'Unable to load saved mission.',
      });
      return false;
    }
    const saved = res.payload.gameState;
    const bundle = createMissionBundle(
      saved.scenarioId ?? 'operation-rising-waters',
      saved.floodIntensity ?? 1.0,
    );
    agentRunner = null;
    const loaded = engine.loadState(saved, bundle.scenario as DisasterScenario);
    audioManager.playClick();
    set({
      gameState: loaded,
      checkpoints: [...engine.getCheckpoints()],
      selectedUnitId: null,
      assignMode: false,
      competitiveMode: false,
      opponentStrategy: null,
      agentState: null,
      tutorialActive: false,
      statusBanner: res.migratedFromV2
        ? 'Legacy v2 save migrated to v3 and restored.'
        : 'Saved mission restored.',
    });
    return true;
  },

  restartMission: () => {
    if (get().competitiveMode && get().opponentStrategy) {
      get().startChampionshipMatch(
        get().gameState.scenarioId,
        get().opponentStrategy!,
        get().gameState.floodIntensity ?? 1.0,
      );
      return;
    }
    const state = engine.reset();
    const active = engine.resume();
    audioManager.playClick();
    set({
      gameState: active ?? state,
      checkpoints: [...engine.getCheckpoints()],
      selectedUnitId: null,
      assignMode: false,
      viewingHistoricalLabel: null,
      statusBanner: 'Mission restarted.',
    });
  },

  saveMission: () => {
    const ok = saveGameState(get().gameState);
    if (ok) {
      audioManager.playClick();
      set({ hasSaveAvailable: true, statusBanner: 'Mission progress saved locally (v3).' });
    } else {
      set({ statusBanner: 'Failed to save mission to browser storage.' });
    }
    return ok;
  },

  tick: (deltaSeconds) => {
    const prevPhase = get().gameState.phase;
    const next = engine.step(deltaSeconds);

    let nextAgentState = get().agentState;
    let nextAgentRecording = get().agentRecording;
    if (get().competitiveMode && agentRunner) {
      const steps = Math.max(1, Math.round(next.timeScale));
      for (let i = 0; i < steps; i++) {
        nextAgentState = agentRunner.stepMatchTick(deltaSeconds);
      }
      if ((next.phase === 'COMPLETED' || next.phase === 'FAILED') && !nextAgentRecording) {
        // Advance agent until finished or same elapsed time for fair final score
        for (let guard = 0; guard < 120; guard++) {
          const ag = agentRunner.getState();
          if (
            ag.phase === 'COMPLETED' ||
            ag.phase === 'FAILED' ||
            ag.metrics.elapsedSeconds >= next.metrics.elapsedSeconds
          ) {
            break;
          }
          nextAgentState = agentRunner.stepMatchTick(deltaSeconds);
        }
        nextAgentRecording = agentRunner.exportRecording();
      }
    }

    let campaignProgress = get().campaignProgress;
    let progression = get().progression;
    let lastRecording = get().lastRecording;

    if (prevPhase === 'ACTIVE' && (next.phase === 'COMPLETED' || next.phase === 'FAILED')) {
      const rec = engine.exportRecording();
      lastRecording = rec;
      void saveMissionRecording(rec);

      const dedupKey = `mission-${rec.missionId}-${rec.seed}-${next.tickCount}`;
      const score = next.scoreBreakdown?.totalScore ?? 0;
      progression = recordMissionStats(
        next.phase === 'COMPLETED',
        score,
        next.metrics.elapsedSeconds,
        next.metrics.casualties,
        dedupKey,
      );

      if (next.phase === 'COMPLETED') {
        audioManager.playSuccess();
        if (next.scoreBreakdown) {
          campaignProgress = recordMissionCompletion(
            next.scenarioId,
            score,
            next.scoreBreakdown.grade,
          );
        }
        progression = unlockAchievement('first-responder').state;
        if (score >= 4500) {
          progression = unlockAchievement('master-strategist').state;
        }
        if (CAMPAIGN_MISSIONS.every((m) => campaignProgress[m.id]?.completed)) {
          progression = unlockAchievement('crisis-commander').state;
        }
        if (get().competitiveMode && nextAgentState) {
          const agentScore = nextAgentState.scoreBreakdown?.totalScore ?? 0;
          if (score > agentScore || nextAgentState.phase === 'FAILED') {
            progression = unlockAchievement('against-machine').state;
          }
        }
      } else {
        audioManager.playAlert();
      }
    }

    set({
      gameState: next,
      checkpoints: [...engine.getCheckpoints()],
      campaignProgress,
      progression,
      lastRecording,
      agentState: nextAgentState,
      agentRecording: nextAgentRecording,
    });
  },

  startOrResume: () => {
    const next = engine.resume();
    audioManager.playClick();
    set({ gameState: next, viewingHistoricalLabel: null });
    advanceTutorialIfMatch(get, set, 'SPEED_CHANGED');
  },

  pause: () => {
    const next = engine.pause();
    audioManager.playClick();
    set({ gameState: next });
    advanceTutorialIfMatch(get, set, 'SPEED_CHANGED');
  },

  setTimeScale: (scale) => {
    const { state } = engine.executeCommand('SET_TIME_SCALE', { scale }, 'human-player');
    audioManager.playClick();
    set({ gameState: state });
    advanceTutorialIfMatch(get, set, 'SPEED_CHANGED');
  },

  selectEntity: (entityId, kind) => {
    audioManager.playClick();
    set((prev) => ({
      gameState: {
        ...prev.gameState,
        selectedEntityId: entityId,
      },
      selectedUnitId: kind === 'UNIT' ? entityId : prev.selectedUnitId,
    }));
    if (kind === 'BUILDING') {
      advanceTutorialIfMatch(get, set, 'BUILDING_SELECTED');
    } else if (kind === 'UNIT') {
      advanceTutorialIfMatch(get, set, 'UNIT_SELECTED');
    }
  },

  selectUnit: (unitId) => {
    audioManager.playClick();
    set((prev) => ({
      selectedUnitId: unitId,
      assignMode: false,
      gameState: {
        ...prev.gameState,
        selectedEntityId: unitId,
      },
    }));
    if (unitId) {
      advanceTutorialIfMatch(get, set, 'UNIT_SELECTED');
    }
  },

  setAssignMode: (active) => {
    audioManager.playClick();
    set({ assignMode: active });
  },

  dispatchUnit: (unitId, target, targetEntityId) => {
    const { state } = engine.executeCommand(
      'DISPATCH_UNIT',
      { unitId, target, targetEntityId },
      'human-player',
    );
    audioManager.playDispatch();
    set({
      gameState: state,
      assignMode: false,
      selectedUnitId: unitId,
    });
    advanceTutorialIfMatch(get, set, 'TASK_ASSIGNED');
  },

  cancelUnitTask: (unitId) => {
    const { state } = engine.executeCommand('CANCEL_TASK', { unitId }, 'human-player');
    audioManager.playClick();
    set({ gameState: state, assignMode: false });
  },

  overrideTaskPriority: (taskId, boost) => {
    const { state } = engine.executeCommand('OVERRIDE_PRIORITY', { taskId, boost }, 'human-player');
    audioManager.playClick();
    set({ gameState: state, statusBanner: 'Priority override recorded in causal history.' });
  },

  applyAllocationPlan: (strategy) => {
    const state = get().gameState;
    const plan =
      strategy === 'HUNGARIAN'
        ? state.allocationComparison?.hungarian
        : state.allocationComparison?.greedy;
    if (!plan || plan.assignments.length === 0) return;

    let nextState = state;
    for (const a of plan.assignments) {
      const task = nextState.tasks?.find((t) => t.id === a.taskId);
      if (task) {
        nextState = engine.executeCommand(
          'APPLY_ALLOCATION',
          { unitId: a.unitId, target: task.targetPosition, targetEntityId: task.id, strategy },
          'human-player',
        ).state;
      }
    }
    audioManager.playDispatch();
    set({
      gameState: nextState,
      statusBanner: `Authorized ${strategy} allocation (${plan.assignments.length} unit(s) dispatched).`,
    });
  },

  createManualCheckpoint: (label) => {
    const snap = engine.createManualCheckpoint(label);
    audioManager.playClick();
    set({
      checkpoints: [...engine.getCheckpoints()],
      statusBanner: `Checkpoint saved: ${snap.label}`,
    });
  },

  restoreHistoricalCheckpoint: (snapshotId) => {
    if (get().competitiveMode) {
      set({ statusBanner: 'Time rewind is disabled in Human vs AI Championship mode.' });
      return false;
    }
    const snap = engine.getCheckpoints().find((c) => c.id === snapshotId);
    if (!snap) return false;
    const restored = engine.restoreCheckpoint(snap, false);
    const paused = engine.pause();
    audioManager.playClick();
    set({
      gameState: paused ?? restored,
      checkpoints: [...engine.getCheckpoints()],
      viewingHistoricalLabel: `Restored: ${snap.label}`,
      statusBanner: `Restored deterministic checkpoint (${snap.label}). Press Resume to continue.`,
    });
    return true;
  },

  setDifficultyMode: (mode) => {
    const next = { ...get().progression, difficultyMode: mode };
    saveProgression(next);
    set({ progression: next });
  },

  awardAchievement: (id, dedupKey) => {
    const res = unlockAchievement(id, dedupKey);
    if (res.newlyUnlocked) {
      set({
        progression: res.state,
        statusBanner: `Achievement Unlocked!`,
      });
    }
  },

  requestCameraPreset: (preset) => {
    audioManager.playClick();
    set((prev) => ({
      cameraPreset: preset,
      cameraRequestNonce: prev.cameraRequestNonce + 1,
    }));
  },

  notifyCameraMoved: () => {
    advanceTutorialIfMatch(get, set, 'CAMERA_MOVED');
  },

  skipTutorial: () => set({ tutorialActive: false }),

  restartTutorial: () => set({ tutorialActive: true, tutorialStepIndex: 0 }),

  clearBanner: () => set({ statusBanner: null }),

  refreshSaveAvailability: () =>
    set({
      hasSaveAvailable: hasValidSavedGame(),
      campaignProgress: loadCampaignProgress(),
      progression: loadProgression(),
    }),
}));

function advanceTutorialIfMatch(
  get: () => SimulationStore,
  set: (partial: Partial<SimulationStore>) => void,
  action: TutorialAction,
) {
  const { tutorialActive, tutorialStepIndex } = get();
  if (!tutorialActive) return;
  const currentStep = TUTORIAL_STEPS[tutorialStepIndex];
  if (!currentStep || currentStep.requiredAction !== action) return;
  if (tutorialStepIndex + 1 >= TUTORIAL_STEPS.length) {
    set({ tutorialActive: false, statusBanner: 'Training complete! Good luck, Commander.' });
  } else {
    set({ tutorialStepIndex: tutorialStepIndex + 1 });
  }
}

export { OPERATION_RISING_WATERS_SEED };
