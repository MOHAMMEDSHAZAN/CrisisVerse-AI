import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CloudRain,
  Compass,
  Cpu,
  GitBranch,
  HelpCircle,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Route,
  Save,
  ShieldAlert,
  Sun,
  Zap,
} from 'lucide-react';
import {
  BENGALURU_INDIRANAGAR_DATASET,
  type GeoBuilding,
  validateGeographicDataset,
} from '@/data/bengaluru/indiranagarUlsoorGeo';
import { useAppStore } from '@/store/useAppStore';
import { BengaluruMinimap } from './BengaluruMinimap';
import type { CameraPreset, LightingMode } from './BengaluruDigitalTwinCanvas';
import { findBengaluruRoute } from './bengaluruRouter';
import {
  BENGALURU_SCENARIOS,
  type BengaluruDifficulty,
  type BengaluruScenarioId,
  type BengaluruSimState,
  createInitialBengaluruState,
  dispatchBengaluruVehicle,
  evaluateCounterfactualBranch,
  recommendBengaluruAction,
  stepBengaluruSimulation,
} from './bengaluruSimulationEngine';

const BengaluruDigitalTwinCanvas = lazy(() =>
  import('./BengaluruDigitalTwinCanvas').then((m) => ({ default: m.BengaluruDigitalTwinCanvas })),
);

const BENGALURU_SAVE_KEY = 'crisisverse_bengaluru_save_v1';

export function BengaluruDigitalTwinView() {
  const setScreen = useAppStore((s) => s.setScreen);
  const [scenarioId, setScenarioId] = useState<BengaluruScenarioId>('bengaluru-ulsoor-monsoon');
  const [difficulty, setDifficulty] = useState<BengaluruDifficulty>('STANDARD');
  const [simState, setSimState] = useState<BengaluruSimState>(() =>
    createInitialBengaluruState('bengaluru-ulsoor-monsoon', 'STANDARD', 8080),
  );
  const [timelineHistory, setTimelineHistory] = useState<BengaluruSimState[]>([]);
  const [paused, setPaused] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('ISOMETRIC');
  const [lightingMode, setLightingMode] = useState<LightingMode>('NIGHT');
  const [rainEnabled, setRainEnabled] = useState(true);
  const [selectedBuilding, setSelectedBuilding] = useState<GeoBuilding | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('blr-v-amb-1');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('blr-task-1');
  const [showTutorial, setShowTutorial] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const validation = useMemo(() => validateGeographicDataset(BENGALURU_INDIRANAGAR_DATASET), []);
  const activeScenario = useMemo(
    () => BENGALURU_SCENARIOS.find((s) => s.id === scenarioId) ?? BENGALURU_SCENARIOS[0],
    [scenarioId],
  );
  const aiRec = useMemo(() => recommendBengaluruAction(simState), [simState]);
  const counterfactual = useMemo(() => evaluateCounterfactualBranch(simState, 12), [simState]);

  const routeComparison = useMemo(() => {
    const v = simState.vehicles.find((x) => x.id === selectedVehicleId);
    const t = simState.tasks.find((x) => x.id === selectedTaskId);
    if (!v || !t) return null;
    const closed = new Set(simState.closedSegmentIds);
    return {
      dijkstra: findBengaluruRoute(v.currentNodeId, t.nodeId, {
        algorithm: 'DIJKSTRA',
        closedSegmentIds: closed,
      }),
      astar: findBengaluruRoute(v.currentNodeId, t.nodeId, {
        algorithm: 'ASTAR',
        closedSegmentIds: closed,
      }),
      biAstar: findBengaluruRoute(v.currentNodeId, t.nodeId, {
        algorithm: 'BIDIRECTIONAL_ASTAR',
        closedSegmentIds: closed,
      }),
    };
  }, [
    selectedTaskId,
    selectedVehicleId,
    simState.closedSegmentIds,
    simState.tasks,
    simState.vehicles,
  ]);

  useEffect(() => {
    if (paused || simState.status !== 'RUNNING') return;
    const timer = window.setInterval(() => {
      setSimState((prev) => {
        setTimelineHistory((hist) => [...hist.slice(-39), prev]);
        return stepBengaluruSimulation(prev);
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [paused, simState.status]);

  const resetScenario = (nextScenario = scenarioId, nextDiff = difficulty) => {
    setPaused(true);
    setTimelineHistory([]);
    const fresh = createInitialBengaluruState(nextScenario, nextDiff, 8080);
    setSimState(fresh);
    setSelectedTaskId(fresh.tasks[0]?.id ?? 'blr-task-1');
  };

  const handleDispatch = (vId = selectedVehicleId, tId = selectedTaskId) => {
    setTimelineHistory((hist) => [...hist.slice(-39), simState]);
    setSimState((prev) => dispatchBengaluruVehicle(prev, vId, tId));
  };

  const handleStep = () => {
    setTimelineHistory((hist) => [...hist.slice(-39), simState]);
    setSimState((prev) => stepBengaluruSimulation(prev));
  };

  const handleRewind = () => {
    if (timelineHistory.length === 0) return;
    setPaused(true);
    const prev = timelineHistory[timelineHistory.length - 1];
    setTimelineHistory((h) => h.slice(0, -1));
    setSimState(prev);
  };

  const handleInjectRoadClosure = () => {
    const seg = BENGALURU_INDIRANAGAR_DATASET.segments.find(
      (s) => !simState.closedSegmentIds.includes(s.id),
    );
    if (!seg) return;
    setSimState((prev) => ({
      ...prev,
      closedSegmentIds: [...prev.closedSegmentIds, seg.id],
      eventLog: [
        {
          tick: prev.tick,
          type: 'SANDBOX_CLOSURE',
          message: `Sandbox closed ${seg.name} (${seg.id}).`,
        },
        ...prev.eventLog.slice(0, 29),
      ],
    }));
  };

  const handleSaveLocal = () => {
    try {
      localStorage.setItem(BENGALURU_SAVE_KEY, JSON.stringify(simState));
      setSaveNotice(`Saved tick ${simState.tick} (${simState.datasetId})`);
      window.setTimeout(() => setSaveNotice(null), 2500);
    } catch {
      setSaveNotice('Local save failed.');
    }
  };

  const handleLoadLocal = () => {
    try {
      const raw = localStorage.getItem(BENGALURU_SAVE_KEY);
      if (!raw) {
        setSaveNotice('No Bengaluru save found.');
        return;
      }
      const parsed = JSON.parse(raw) as BengaluruSimState;
      if (parsed.datasetId !== BENGALURU_INDIRANAGAR_DATASET.datasetId) {
        setSaveNotice('Incompatible dataset version.');
        return;
      }
      setSimState(parsed);
      setSaveNotice(`Loaded tick ${parsed.tick}`);
    } catch {
      setSaveNotice('Corrupt local save.');
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-4 py-2 text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setScreen('MENU')}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-semibold hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Menu
          </button>
          <div>
            <div className="font-bold text-cyan-300">
              Bengaluru 3D Digital Twin — Indiranagar & Ulsoor ({simState.datasetId})
            </div>
            <div className="text-[10px] text-slate-400">
              {BENGALURU_INDIRANAGAR_DATASET.attribution} · {validation.nodeCount} nodes ·{' '}
              {validation.segmentCount} roads · {validation.buildingCount} buildings (
              {validation.estimatedHeightCount} estimated heights)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Bengaluru Scenario"
            value={scenarioId}
            onChange={(e) => {
              const id = e.target.value as BengaluruScenarioId;
              setScenarioId(id);
              resetScenario(id, difficulty);
            }}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
          >
            {BENGALURU_SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Difficulty"
            value={difficulty}
            onChange={(e) => {
              const d = e.target.value as BengaluruDifficulty;
              setDifficulty(d);
              resetScenario(scenarioId, d);
            }}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
          >
            <option value="STANDARD">Standard</option>
            <option value="MONSOON_SEVERE">Monsoon Severe</option>
            <option value="CASCADING_CRISIS">Cascading Crisis</option>
          </select>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="flex cursor-pointer items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1 font-bold text-slate-950 hover:bg-cyan-400"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? 'Run' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={handleStep}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 hover:bg-slate-700"
          >
            Step +1
          </button>
          <button
            type="button"
            onClick={handleRewind}
            disabled={timelineHistory.length === 0}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 hover:bg-slate-700 disabled:opacity-40"
          >
            Rewind
          </button>
          <button
            type="button"
            onClick={() => resetScenario()}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={() => setShowTutorial((t) => !t)}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 hover:bg-slate-700"
          >
            <HelpCircle className="h-3.5 w-3.5" /> Guide
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left HUD: Metrics, Vehicles & Tasks */}
        <aside className="flex flex-col gap-3 overflow-y-auto border-r border-slate-800 bg-slate-900/70 p-3 text-xs lg:col-span-3">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
            {activeScenario.educationalDisclaimer}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-[10px] text-slate-400">Tick / Status</div>
              <div className="font-mono font-bold text-cyan-300">
                T{simState.tick} · {simState.status}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-[10px] text-slate-400">Score / Budget</div>
              <div className="font-mono font-bold text-emerald-300">
                {simState.score} · {simState.resources}u
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-[10px] text-slate-400">Rescued / Casualties</div>
              <div className="font-mono font-bold">
                <span className="text-emerald-400">{simState.rescuedPopulation}</span> /{' '}
                <span className="text-rose-400">{simState.casualties}</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-[10px] text-slate-400">BESCOM / Hospitals</div>
              <div className="font-mono font-bold text-amber-300">
                {simState.powerGridOnline ? 'ONLINE' : 'OUTAGE'} · {simState.hospitalCapacityPct}%
              </div>
            </div>
          </div>

          {/* Dispatch Controls */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/90 p-2.5">
            <div className="mb-1.5 font-semibold text-cyan-300">Emergency Vehicle Dispatch</div>
            <label className="mb-1 block text-[10px] text-slate-400">Vehicle</label>
            <select
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="mb-2 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1"
            >
              {simState.vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} ({v.status})
                </option>
              ))}
            </select>

            <label className="mb-1 block text-[10px] text-slate-400">Rescue Task</label>
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="mb-2 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1"
            >
              {simState.tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} [{t.status}] · {t.populationCount} pop · DL T{t.deadlineTick}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => handleDispatch()}
              className="w-full cursor-pointer rounded-lg bg-emerald-500 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
            >
              Dispatch Selected Unit (-10u)
            </button>
          </div>

          {/* Sandbox & Save Controls */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleInjectRoadClosure}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
            >
              <Zap className="h-3 w-3" /> Close Road
            </button>
            <button
              type="button"
              onClick={handleSaveLocal}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] hover:bg-slate-700"
            >
              <Save className="h-3 w-3" /> Save
            </button>
            <button
              type="button"
              onClick={handleLoadLocal}
              className="flex-1 cursor-pointer rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] hover:bg-slate-700"
            >
              Load
            </button>
          </div>
          {saveNotice && <div className="text-[10px] text-emerald-300">{saveNotice}</div>}

          <BengaluruMinimap vehicles={simState.vehicles} hazards={simState.hazards} />
        </aside>

        {/* Center 3D Viewport */}
        <main className="relative min-h-[360px] bg-slate-950 lg:col-span-6">
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Loading Bengaluru 3D Digital Twin...
              </div>
            }
          >
            <BengaluruDigitalTwinCanvas
              simState={simState}
              cameraPreset={cameraPreset}
              lightingMode={lightingMode}
              rainEnabled={rainEnabled}
              selectedBuildingId={selectedBuilding?.id ?? null}
              selectedVehicleId={selectedVehicleId}
              highlightRouteNodeIds={routeComparison?.astar.nodeIds ?? []}
              onSelectBuilding={setSelectedBuilding}
              onSelectVehicle={setSelectedVehicleId}
            />
          </Suspense>

          {/* Camera & Environment Controls */}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/85 p-1.5 text-[11px]">
            {(['ISOMETRIC', 'TOP_DOWN', 'ORBIT'] as CameraPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCameraPreset(p)}
                className={`flex cursor-pointer items-center gap-1 rounded px-2 py-1 ${
                  cameraPreset === p
                    ? 'bg-cyan-500 font-bold text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Compass className="h-3 w-3" /> {p.replace('_', ' ')}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setLightingMode((m) => (m === 'DAY' ? 'NIGHT' : 'DAY'))}
              className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-slate-300 hover:bg-slate-800"
            >
              {lightingMode === 'DAY' ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
              {lightingMode}
            </button>
            <button
              type="button"
              onClick={() => setRainEnabled((r) => !r)}
              className={`flex cursor-pointer items-center gap-1 rounded px-2 py-1 ${
                rainEnabled ? 'text-cyan-300' : 'text-slate-400'
              }`}
            >
              <CloudRain className="h-3 w-3" /> Rain
            </button>
          </div>

          {selectedBuilding && (
            <div className="absolute bottom-3 left-3 max-w-xs rounded-lg border border-cyan-500/40 bg-slate-950/90 p-2.5 text-[11px]">
              <div className="font-bold text-cyan-300">{selectedBuilding.name}</div>
              <div className="text-slate-300">
                OSM: {selectedBuilding.osmId} · Type: {selectedBuilding.buildingType}
              </div>
              <div className="text-slate-400">
                Height: {selectedBuilding.heightMeters}m (
                {selectedBuilding.heightEstimated ? 'Estimated' : 'OSM-mapped'}) · Occupancy:{' '}
                {selectedBuilding.syntheticOccupancy}
              </div>
            </div>
          )}

          {showTutorial && (
            <div className="absolute top-14 right-3 max-w-xs rounded-lg border border-emerald-500/40 bg-slate-950/95 p-3 text-[11px] text-slate-200">
              <div className="mb-1 font-bold text-emerald-300">Bengaluru Digital Twin Guide</div>
              <ol className="list-decimal space-y-1 pl-4">
                <li>Select a vehicle and rescue task, then click Dispatch (-10u).</li>
                <li>Click Run or Step +1 to advance geographic movement and hazards.</li>
                <li>Compare Dijkstra, A*, and Bidirectional A* on the right panel.</li>
                <li>Click any 3D building to inspect OSM ID and height provenance.</li>
              </ol>
            </div>
          )}
        </main>

        {/* Right HUD: Routing Comparison, Explainable AI & Event Log */}
        <aside className="flex flex-col gap-3 overflow-y-auto border-l border-slate-800 bg-slate-900/70 p-3 text-xs lg:col-span-3">
          {routeComparison && (
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-cyan-300">
                <Route className="h-3.5 w-3.5" /> Routing Benchmark (Live)
              </div>
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-slate-800 text-left text-slate-400">
                    <th>Algo</th>
                    <th>Dist</th>
                    <th>Nodes</th>
                    <th>ms</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Dijkstra</td>
                    <td>{routeComparison.dijkstra.totalDistanceMeters}m</td>
                    <td>{routeComparison.dijkstra.nodesExplored}</td>
                    <td>{routeComparison.dijkstra.executionTimeMs}</td>
                  </tr>
                  <tr>
                    <td>A*</td>
                    <td>{routeComparison.astar.totalDistanceMeters}m</td>
                    <td>{routeComparison.astar.nodesExplored}</td>
                    <td>{routeComparison.astar.executionTimeMs}</td>
                  </tr>
                  <tr>
                    <td>Bi-A*</td>
                    <td>{routeComparison.biAstar.totalDistanceMeters}m</td>
                    <td>{routeComparison.biAstar.nodesExplored}</td>
                    <td>{routeComparison.biAstar.executionTimeMs}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-300">
              <Cpu className="h-3.5 w-3.5" /> Explainable AI Dispatch
            </div>
            {aiRec ? (
              <>
                <div className="text-[11px] text-slate-200">{aiRec.reason}</div>
                <div className="mt-1 text-[10px] text-slate-400">
                  Source: {aiRec.recommendationSource} ({aiRec.modelId})
                </div>
                <div className="mt-1 text-[10px] text-amber-300">{aiRec.compatibilityNote}</div>
                <button
                  type="button"
                  onClick={() => handleDispatch(aiRec.vehicleId, aiRec.taskId)}
                  className="mt-2 w-full cursor-pointer rounded bg-cyan-500/20 py-1 font-semibold text-cyan-300 hover:bg-cyan-500/30"
                >
                  Accept AI Dispatch ({aiRec.vehicleId} → {aiRec.taskId})
                </button>
              </>
            ) : (
              <div className="text-[11px] text-slate-400">No idle units or pending tasks.</div>
            )}
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-purple-300">
              <GitBranch className="h-3.5 w-3.5" /> Counterfactual Preview (12 ticks)
            </div>
            <div className="text-[11px] text-slate-300">{counterfactual.summary}</div>
          </div>

          <div className="flex-1 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-300">
              <Activity className="h-3.5 w-3.5" /> Event Log ({simState.closedSegmentIds.length}{' '}
              closed)
            </div>
            <div className="space-y-1 text-[10px] text-slate-400">
              {simState.eventLog.slice(0, 10).map((ev, idx) => (
                <div key={`${ev.tick}-${idx}`} className="border-b border-slate-900 pb-1">
                  <span className="font-mono text-cyan-400">T{ev.tick}</span>{' '}
                  <span className="text-slate-200">{ev.message}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-slate-500">
            <ShieldAlert className="h-3 w-3" /> Educational digital twin · Not live emergency
            telemetry
          </div>
        </aside>
      </div>
    </div>
  );
}
