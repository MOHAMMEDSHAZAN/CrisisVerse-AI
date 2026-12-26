import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Crosshair,
  Eye,
  Flame,
  GitBranch,
  GitFork,
  HeartPulse,
  HelpCircle,
  History,
  Home,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Siren,
  Swords,
  Truck,
  XCircle,
} from 'lucide-react';
import { JavaTacticalPanel } from '@/features/optimization/JavaTacticalPanel';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';
import { Minimap } from './Minimap';

export function TacticalHud() {
  const gameState = useSimulationStore((s) => s.gameState);
  const selectedUnitId = useSimulationStore((s) => s.selectedUnitId);
  const assignMode = useSimulationStore((s) => s.assignMode);
  const statusBanner = useSimulationStore((s) => s.statusBanner);

  const startOrResume = useSimulationStore((s) => s.startOrResume);
  const pause = useSimulationStore((s) => s.pause);
  const setTimeScale = useSimulationStore((s) => s.setTimeScale);
  const selectUnit = useSimulationStore((s) => s.selectUnit);
  const setAssignMode = useSimulationStore((s) => s.setAssignMode);
  const dispatchUnit = useSimulationStore((s) => s.dispatchUnit);
  const cancelUnitTask = useSimulationStore((s) => s.cancelUnitTask);
  const requestCameraPreset = useSimulationStore((s) => s.requestCameraPreset);
  const saveMission = useSimulationStore((s) => s.saveMission);
  const restartMission = useSimulationStore((s) => s.restartMission);
  const restartTutorial = useSimulationStore((s) => s.restartTutorial);
  const overrideTaskPriority = useSimulationStore((s) => s.overrideTaskPriority);
  const applyAllocationPlan = useSimulationStore((s) => s.applyAllocationPlan);
  const clearBanner = useSimulationStore((s) => s.clearBanner);

  const setScreen = useAppStore((s) => s.setScreen);
  const setModal = useAppStore((s) => s.setModal);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const competitiveMode = useSimulationStore((s) => s.competitiveMode);
  const opponentStrategy = useSimulationStore((s) => s.opponentStrategy);
  const agentState = useSimulationStore((s) => s.agentState);
  const viewingHistoricalLabel = useSimulationStore((s) => s.viewingHistoricalLabel);
  const createManualCheckpoint = useSimulationStore((s) => s.createManualCheckpoint);

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [fps, setFps] = useState<number>(60);

  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      frames += 1;
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const cycleGraphicsQuality = () => {
    const order = ['LOW', 'MEDIUM', 'HIGH'] as const;
    const idx = order.indexOf(settings.graphicsQuality);
    updateSettings({ graphicsQuality: order[(idx + 1) % order.length] });
  };

  const isRunning = gameState.phase === 'ACTIVE';
  const tasks = gameState.tasks ?? [];
  const activeTasks = tasks.filter((t) => !t.completed);
  const civilians = gameState.civilians ?? [];
  const events = gameState.events ?? [];
  const resources = gameState.resources;

  const selectedUnit = gameState.units.find((u) => u.id === selectedUnitId) ?? null;
  const selectedBuilding = gameState.city?.buildings.find(
    (b) => b.id === gameState.selectedEntityId,
  );
  const selectedHazard = gameState.hazards.find((h) => h.id === gameState.selectedEntityId);

  const timeLimit = gameState.timeLimitSeconds ?? 360;
  const remainingSec = Math.max(0, Math.round(timeLimit - gameState.metrics.elapsedSeconds));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3">
      {/* Top HUD */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/70 bg-slate-900/90 px-3.5 py-2.5 shadow-xl">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setScreen('MENU')}
            title="Return to Main Menu"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <Home className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-wide text-slate-100">
                {gameState.scenarioTitle}
              </h1>
              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                FICTIONAL SIM
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {gameState.city?.name ?? 'Bengaluru-Inspired Sector'} ·{' '}
              {assignMode
                ? 'SELECT A TARGET BUILDING OR SOS MARKER TO DISPATCH'
                : 'Select a unit to dispatch'}
            </p>
          </div>
        </div>

        {/* Center Telemetry */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <MetricPill
            icon={<ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />}
            label="Rescued"
            value={`${gameState.metrics.populationEvacuated} / ${
              gameState.metrics.populationEvacuated + gameState.metrics.populationAtRisk
            }`}
          />
          <MetricPill
            icon={<AlertTriangle className="h-3.5 w-3.5 text-amber-400" />}
            label="Emergencies"
            value={String(activeTasks.length)}
          />
          <MetricPill
            icon={<HeartPulse className="h-3.5 w-3.5 text-rose-400" />}
            label="Med Kits"
            value={String(resources?.medicalKits ?? 0)}
          />
          <div className="font-mono-telemetry rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-100">
            {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, '0')} LEFT
          </div>
          <button
            type="button"
            onClick={cycleGraphicsQuality}
            title="Cycle 3D Graphics Quality (LOW / MEDIUM / HIGH)"
            className="font-mono-telemetry cursor-pointer rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/60"
          >
            GFX: {settings.graphicsQuality} · {fps} FPS
          </button>
        </div>

        {/* Speed & System Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={isRunning ? pause : startOrResume}
            className="flex cursor-pointer items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isRunning ? 'Pause' : 'Resume'}
          </button>

          {[1, 2, 4].map((scale) => (
            <button
              key={scale}
              type="button"
              onClick={() => setTimeScale(scale)}
              className={`cursor-pointer rounded-md px-2 py-1 text-xs font-semibold ${
                gameState.timeScale === scale
                  ? 'bg-cyan-500/25 text-cyan-300 ring-1 ring-cyan-500/50'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {scale}x
            </button>
          ))}

          <button
            type="button"
            onClick={() => setModal('REPLAY')}
            title="Crisis Replay & Time Travel"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            <History className="h-3.5 w-3.5 text-cyan-400" />
            Replay
          </button>
          {!competitiveMode && (
            <button
              type="button"
              onClick={() => setModal('TIMELINES')}
              title="Alternate Reality Timelines"
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-amber-300 hover:bg-slate-700"
            >
              <GitFork className="h-3.5 w-3.5" />
              Branch
            </button>
          )}
          <button
            type="button"
            onClick={() => createManualCheckpoint()}
            title="Create Simulation Checkpoint"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            CP
          </button>
          <button
            type="button"
            onClick={() => setModal('BUTTERFLY')}
            title="Butterfly Effect Causal Graph"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-cyan-300 hover:bg-slate-700"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Causal
          </button>
          <button
            type="button"
            onClick={() => setModal('ALGO_LAB')}
            title="Algorithm Visualization Lab"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-amber-300 hover:bg-slate-700"
          >
            <Cpu className="h-3.5 w-3.5" />
            Lab
          </button>
          <button
            type="button"
            onClick={saveMission}
            title="Save Mission"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            <Save className="h-3.5 w-3.5 text-emerald-400" />
            Save
          </button>
          <button
            type="button"
            onClick={restartMission}
            title="Restart Mission"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={restartTutorial}
            title="Training Tutorial"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-cyan-300 hover:bg-slate-700"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Competitive Human vs AI Scoreboard OR Historical Banner */}
      {competitiveMode && agentState && (
        <div className="pointer-events-auto mx-auto mt-2 flex flex-wrap items-center gap-4 rounded-xl border border-cyan-500/40 bg-slate-900/95 px-4 py-1.5 text-xs shadow-lg">
          <span className="flex items-center gap-1.5 font-bold text-cyan-300">
            <Swords className="h-3.5 w-3.5" />
            HUMAN vs {opponentStrategy}
          </span>
          <span className="text-slate-200">
            You:{' '}
            <strong className="text-emerald-300">{gameState.metrics.populationEvacuated}</strong>{' '}
            rescued ({gameState.scoreBreakdown?.totalScore ?? 0} pts)
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-slate-200">
            AI: <strong className="text-amber-300">{agentState.metrics.populationEvacuated}</strong>{' '}
            rescued ({agentState.scoreBreakdown?.totalScore ?? 0} pts)
          </span>
        </div>
      )}
      {viewingHistoricalLabel && (
        <div className="pointer-events-auto mx-auto mt-1 rounded-lg border border-amber-500/50 bg-amber-950/90 px-3 py-1 text-xs font-semibold text-amber-200">
          {viewingHistoricalLabel} (Deterministic State Restoration)
        </div>
      )}

      {/* Status Banner */}
      {statusBanner && (
        <div className="pointer-events-auto mx-auto mt-2 flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-slate-900/95 px-3 py-1.5 text-xs text-cyan-200 shadow-lg">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={clearBanner}
            className="cursor-pointer text-slate-400 hover:text-white"
          >
            ×
          </button>
        </div>
      )}

      {/* Middle Panels */}
      <div className="my-2 flex flex-1 items-stretch justify-between gap-3 overflow-hidden">
        {/* Left Panel */}
        <div className="pointer-events-auto flex items-start">
          {leftCollapsed ? (
            <button
              type="button"
              onClick={() => setLeftCollapsed(false)}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2 py-2 text-xs text-slate-300 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
              Intel
            </button>
          ) : (
            <aside className="flex max-h-full w-72 flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700/70 bg-slate-900/90 p-3 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                  Mission & Alerts
                </span>
                <button
                  type="button"
                  onClick={() => setLeftCollapsed(true)}
                  className="cursor-pointer text-slate-400 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              {/* Objectives */}
              <div className="flex flex-col gap-1.5">
                {gameState.objectives.map((obj) => (
                  <div
                    key={obj.id}
                    className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-xs"
                  >
                    <CheckCircle2
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        obj.completed ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    />
                    <span className={obj.completed ? 'text-emerald-200' : 'text-slate-300'}>
                      {obj.description}
                    </span>
                  </div>
                ))}
              </div>

              {/* Active Emergency Alerts */}
              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                  Active Emergencies ({activeTasks.length})
                </div>
                {activeTasks.length === 0 ? (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-2 text-xs text-emerald-300">
                    All emergency tasks completed!
                  </div>
                ) : (
                  activeTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col gap-1 rounded-lg border border-slate-800 bg-slate-950/80 p-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-slate-100">{task.title}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            task.priority === 'CRITICAL'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{task.description}</p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>
                          Priority Score:{' '}
                          <strong className="text-cyan-300">
                            {gameState.priorityBreakdowns?.find((p) => p.taskId === task.id)
                              ?.totalPriorityScore ?? 0}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => overrideTaskPriority(task.id, 35)}
                          className="cursor-pointer rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300 hover:bg-slate-700"
                        >
                          Boost +35
                        </button>
                      </div>
                      {task.assignedUnitId ? (
                        <div className="text-[10px] text-cyan-300">
                          Assigned: {task.assignedUnitId} ({task.progressPercent}%)
                        </div>
                      ) : selectedUnit ? (
                        <button
                          type="button"
                          onClick={() =>
                            dispatchUnit(selectedUnit.id, task.targetPosition, task.id)
                          }
                          className="mt-1 cursor-pointer rounded bg-cyan-500/20 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/30"
                        >
                          Dispatch {selectedUnit.callsign}
                        </button>
                      ) : (
                        <div className="text-[10px] text-slate-500">
                          Select a unit below to dispatch
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Selected Object Inspector */}
              {(selectedBuilding || selectedUnit || selectedHazard) && (
                <div className="rounded-lg border border-cyan-500/30 bg-slate-950/90 p-2.5 text-xs">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold text-cyan-300">
                    <Building2 className="h-3.5 w-3.5" />
                    Selected Inspector
                  </div>
                  {selectedUnit && (
                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div className="font-semibold text-white">{selectedUnit.callsign}</div>
                      <div>Type: {selectedUnit.type}</div>
                      <div>Status: {selectedUnit.status}</div>
                      <div>
                        Passengers: {selectedUnit.onboardCount} / {selectedUnit.capacity}
                      </div>
                      <div>Fuel: {selectedUnit.fuelPercent.toFixed(0)}%</div>
                      {selectedUnit.currentTask && (
                        <div className="text-cyan-300">Task: {selectedUnit.currentTask}</div>
                      )}
                    </div>
                  )}
                  {selectedBuilding && !selectedUnit && (
                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div className="font-semibold text-white">{selectedBuilding.name}</div>
                      <div>Category: {selectedBuilding.category}</div>
                      <div>
                        Status:{' '}
                        <span
                          className={selectedBuilding.flooded ? 'text-sky-400' : 'text-emerald-400'}
                        >
                          {selectedBuilding.flooded ? 'FLOODED' : 'OPERATIONAL'}
                        </span>
                      </div>
                      <div>
                        Occupancy: {selectedBuilding.occupied} / {selectedBuilding.capacity}
                      </div>
                    </div>
                  )}
                  {selectedHazard && !selectedUnit && !selectedBuilding && (
                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div className="font-semibold text-sky-300">{selectedHazard.label}</div>
                      <div>Severity: {selectedHazard.severity}</div>
                      <div>Radius: {selectedHazard.radiusMeters}m</div>
                      <div>Intensity: {Math.round(selectedHazard.intensity * 100)}%</div>
                    </div>
                  )}
                </div>
              )}
            </aside>
          )}
        </div>

        {/* Right Panel */}
        <div className="pointer-events-auto flex items-start">
          {rightCollapsed ? (
            <button
              type="button"
              onClick={() => setRightCollapsed(false)}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2 py-2 text-xs text-slate-300 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
              Ops
            </button>
          ) : (
            <aside className="flex max-h-full w-76 flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700/70 bg-slate-900/90 p-3 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                  Operations & Map
                </span>
                <button
                  type="button"
                  onClick={() => setRightCollapsed(true)}
                  className="cursor-pointer text-slate-400 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <Minimap
                city={gameState.city}
                units={gameState.units}
                shelters={gameState.shelters}
                civilians={civilians}
              />

              {/* Shelter & Hospital Capacity */}
              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] font-semibold tracking-wider text-emerald-400 uppercase">
                  Shelters & Hospitals
                </div>
                {gameState.shelters.map((s) => {
                  const pct = Math.min(100, Math.round((s.occupied / s.capacity) * 100));
                  return (
                    <div
                      key={s.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-[11px]"
                    >
                      <div className="flex items-center justify-between text-slate-200">
                        <span className="truncate font-medium">{s.name}</span>
                        <span className="font-mono-telemetry text-emerald-300">
                          {s.occupied}/{s.capacity}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Infrastructure Status */}
              {gameState.infrastructure && gameState.infrastructure.length > 0 && (
                <div className="flex flex-col gap-1">
                  <div className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                    Infrastructure Grid
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    {gameState.infrastructure
                      .filter(
                        (n) => n.category === 'POWER_SUBSTATION' || n.category === 'TRAFFIC_SIGNAL',
                      )
                      .map((n) => (
                        <div
                          key={n.id}
                          className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/70 px-1.5 py-1"
                        >
                          <span className="truncate text-slate-300">{n.name.split(' ')[0]}</span>
                          <span
                            className={
                              n.status === 'ONLINE'
                                ? 'text-emerald-400'
                                : n.status === 'DEGRADED'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            }
                          >
                            {n.status}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Java / Local Algorithmic Optimization Panel */}
              <JavaTacticalPanel />

              {/* Hungarian vs Greedy Allocation */}
              {gameState.allocationComparison &&
                gameState.allocationComparison.hungarian.assignments.length > 0 && (
                  <div className="flex flex-col gap-1.5 rounded-lg border border-emerald-500/30 bg-slate-950/80 p-2 text-[11px]">
                    <div className="flex items-center justify-between font-semibold text-emerald-300">
                      <span>Hungarian Allocation</span>
                      <span className="font-mono-telemetry text-[10px]">
                        Cost: {gameState.allocationComparison.hungarian.totalCost.toFixed(0)}m
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Greedy baseline: {gameState.allocationComparison.greedy.totalCost.toFixed(0)}m
                      {' · '}
                      {gameState.allocationComparison.hungarian.assignments.length} optimal pair(s)
                    </div>
                    <button
                      type="button"
                      onClick={() => applyAllocationPlan('HUNGARIAN')}
                      className="cursor-pointer rounded bg-emerald-500/20 py-1 font-semibold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      Authorize Hungarian Plan
                    </button>
                  </div>
                )}

              {/* Rule-Based Tactical Guidance */}
              {gameState.recommendations.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
                    <span>Rule-Based Guidance</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">
                      LOCAL RULES
                    </span>
                  </div>
                  {gameState.recommendations.slice(0, 1).map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-lg border border-cyan-500/30 bg-slate-950/80 p-2 text-[11px]"
                    >
                      <div className="font-semibold text-cyan-200">{rec.title}</div>
                      <p className="mt-0.5 text-slate-400">{rec.rationale}</p>
                      {rec.suggestedUnitId && rec.suggestedTarget && (
                        <button
                          type="button"
                          onClick={() =>
                            dispatchUnit(
                              rec.suggestedUnitId!,
                              rec.suggestedTarget!,
                              rec.suggestedTaskId,
                            )
                          }
                          className="mt-1.5 w-full cursor-pointer rounded bg-cyan-500/20 py-1 font-medium text-cyan-200 hover:bg-cyan-500/30"
                        >
                          Execute Suggested Dispatch
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Event Log */}
              <div className="flex flex-col gap-1">
                <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Simulation Log
                </div>
                <div className="flex max-h-28 flex-col gap-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/80 p-2 text-[10px]">
                  {events.slice(0, 8).map((ev) => (
                    <div
                      key={ev.id}
                      className={
                        ev.level === 'CRITICAL'
                          ? 'text-rose-300'
                          : ev.level === 'WARNING'
                            ? 'text-amber-300'
                            : ev.level === 'SUCCESS'
                              ? 'text-emerald-300'
                              : 'text-slate-400'
                      }
                    >
                      <span className="font-mono-telemetry mr-1 text-slate-500">
                        [{ev.timestampSec.toFixed(0)}s]
                      </span>
                      {ev.message}
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Bottom Command Bar */}
      <footer className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-700/70 bg-slate-900/95 px-3 py-2 shadow-xl">
        {/* Vehicle Quick Select */}
        {gameState.units.map((u) => {
          const isSelected = selectedUnitId === u.id;
          const Icon =
            u.type === 'AMBULANCE'
              ? HeartPulse
              : u.type === 'FIRE_TRUCK'
                ? Flame
                : u.type === 'POLICE_VEHICLE'
                  ? Shield
                  : Truck;
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => selectUnit(u.id)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                isSelected
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{u.callsign}</span>
              <span className="rounded bg-slate-950/70 px-1 py-0.5 text-[9px] text-slate-400">
                {u.status}
              </span>
            </button>
          );
        })}

        <div className="mx-1 h-5 w-px bg-slate-700" />

        {/* Task & Camera Commands */}
        <button
          type="button"
          disabled={!selectedUnit}
          onClick={() => setAssignMode(!assignMode)}
          className={`flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
            assignMode
              ? 'bg-amber-500 text-slate-950'
              : 'bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
          }`}
        >
          <Siren className="h-3.5 w-3.5" />
          {assignMode ? 'Click Target...' : 'Assign Task'}
        </button>

        <button
          type="button"
          disabled={!selectedUnit || selectedUnit.status === 'IDLE'}
          onClick={() => selectedUnit && cancelUnitTask(selectedUnit.id)}
          className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <XCircle className="h-3.5 w-3.5 text-rose-400" />
          Cancel
        </button>

        <button
          type="button"
          disabled={!selectedUnit}
          onClick={() => requestCameraPreset('FOCUS')}
          className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
          Focus
        </button>

        <div className="mx-1 h-5 w-px bg-slate-700" />

        <button
          type="button"
          onClick={() => requestCameraPreset('ISOMETRIC')}
          className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700"
        >
          <Compass className="h-3.5 w-3.5" />
          Iso
        </button>
        <button
          type="button"
          onClick={() => requestCameraPreset('TOP_DOWN')}
          className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700"
        >
          <Eye className="h-3.5 w-3.5" />
          Top
        </button>
        <button
          type="button"
          onClick={() => requestCameraPreset('RESET')}
          className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700"
        >
          <Activity className="h-3.5 w-3.5" />
          Reset Cam
        </button>
      </footer>
    </div>
  );
}

function MetricPill({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {icon}
      <div>
        <div className="text-[9px] tracking-wide text-slate-400 uppercase">{label}</div>
        <div className="font-mono-telemetry text-xs font-semibold text-slate-100">{value}</div>
      </div>
    </div>
  );
}
