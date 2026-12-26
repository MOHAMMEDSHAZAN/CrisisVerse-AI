import { useEffect, useMemo, useState } from 'react';
import {
  type GraphAlgorithm,
  type RoadGraph,
  generateBengaluruInspiredCity,
  runInstrumentedSearch,
} from '@sim/index';
import { Pause, Play, RotateCcw, StepForward, X } from 'lucide-react';
import { AiTrainingLabSection } from '@/features/ai-training/AiTrainingLabSection';
import { JavaOptimizationLabSection } from '@/features/optimization/JavaOptimizationLabSection';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';

const ALGORITHMS: GraphAlgorithm[] = ['DIJKSTRA', 'ASTAR', 'BFS', 'DFS'];

export function AlgorithmLabModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const city = useSimulationStore((s) => s.gameState.city);

  const fallbackCity = useMemo(() => generateBengaluruInspiredCity(20261224), []);
  const graph: RoadGraph = city?.roadGraph ?? fallbackCity.roadGraph;
  const nodeIds = useMemo(() => Object.keys(graph.nodes).sort(), [graph]);

  const [algorithm, setAlgorithm] = useState<GraphAlgorithm>('DIJKSTRA');
  const [startNodeId, setStartNodeId] = useState('N_0_0');
  const [endNodeId, setEndNodeId] = useState('N_5_5');
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(220);

  const awardAchievement = useSimulationStore((s) => s.awardAchievement);

  const result = useMemo(
    () => runInstrumentedSearch(graph, startNodeId, endNodeId, algorithm),
    [graph, startNodeId, endNodeId, algorithm],
  );

  const comparison = useMemo(() => {
    const dijkstra = runInstrumentedSearch(graph, startNodeId, endNodeId, 'DIJKSTRA');
    const astar = runInstrumentedSearch(graph, startNodeId, endNodeId, 'ASTAR');
    return { dijkstra, astar };
  }, [graph, startNodeId, endNodeId]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev + 1 >= result.visitedOrder.length) {
          setPlaying(false);
          return result.visitedOrder.length;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, result.visitedOrder.length, speedMs]);

  if (modal !== 'ALGO_LAB') return null;

  const visitedSet = new Set(result.visitedOrder.slice(0, stepIndex));
  const frontierSet = new Set(
    result.frontierSnapshots[
      Math.min(stepIndex, Math.max(0, result.frontierSnapshots.length - 1))
    ] ?? [],
  );
  const pathFinished = stepIndex >= result.visitedOrder.length;
  const pathEdgeSet = new Set(pathFinished ? result.pathEdgeIds : []);
  const toSvg = (v: number) => ((v + 30) / 60) * 320;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Algorithm Visualization Laboratory</h2>
            <p className="text-xs text-slate-400">
              Live instrumented execution on the active 6×6 city road graph (respecting blocked
              roads).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModal('XAI_LAB')}
              className="cursor-pointer rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
            >
              Explainable AI Lab
            </button>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
          <div className="flex items-center gap-1.5">
            {ALGORITHMS.map((alg) => (
              <button
                key={alg}
                type="button"
                onClick={() => {
                  setAlgorithm(alg);
                  setStepIndex(0);
                  setPlaying(false);
                  if (alg === 'ASTAR') awardAchievement('algorithm-specialist');
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold ${
                  algorithm === alg
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {alg}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1.5 text-slate-300">
            <span>Start:</span>
            <select
              value={startNodeId}
              onChange={(e) => {
                setStartNodeId(e.target.value);
                setStepIndex(0);
                setPlaying(false);
              }}
              className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-100"
            >
              {nodeIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-300">
            <span>Goal:</span>
            <select
              value={endNodeId}
              onChange={(e) => {
                setEndNodeId(e.target.value);
                setStepIndex(0);
                setPlaying(false);
              }}
              className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-100"
            >
              {nodeIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlaying(!playing)}
              className="flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-500/30"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => setStepIndex((s) => Math.min(result.visitedOrder.length, s + 1))}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 hover:bg-slate-700"
            >
              <StepForward className="h-3.5 w-3.5" />
              Step
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIndex(0);
              }}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <select
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-200"
            >
              <option value={380}>Slow</option>
              <option value={200}>Normal</option>
              <option value={70}>Fast</option>
            </select>
          </div>
        </div>

        {/* Graph Canvas & Stats */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
            <svg viewBox="0 0 320 320" className="h-72 w-full">
              {Object.values(graph.edges).map((e) => {
                const a = graph.nodes[e.fromNodeId];
                const b = graph.nodes[e.toNodeId];
                if (!a || !b) return null;
                const onPath = pathEdgeSet.has(e.id);
                return (
                  <line
                    key={e.id}
                    x1={toSvg(a.position.x)}
                    y1={toSvg(a.position.z)}
                    x2={toSvg(b.position.x)}
                    y2={toSvg(b.position.z)}
                    stroke={e.blocked ? '#ef4444' : onPath ? '#10b981' : '#334155'}
                    strokeWidth={onPath ? 4 : e.blocked ? 2.5 : 1.8}
                    strokeDasharray={e.blocked ? '4 3' : undefined}
                  />
                );
              })}

              {Object.values(graph.nodes).map((n) => {
                const isStart = n.id === startNodeId;
                const isEnd = n.id === endNodeId;
                const isVisited = visitedSet.has(n.id);
                const isFrontier = frontierSet.has(n.id);
                const fill = isStart
                  ? '#22d3ee'
                  : isEnd
                    ? '#10b981'
                    : isVisited
                      ? '#3b82f6'
                      : isFrontier
                        ? '#f59e0b'
                        : '#475569';
                return (
                  <circle
                    key={n.id}
                    cx={toSvg(n.position.x)}
                    cy={toSvg(n.position.z)}
                    r={isStart || isEnd ? 7 : 5}
                    fill={fill}
                    stroke="#0f172a"
                    strokeWidth={1.5}
                  />
                );
              })}
            </svg>
            <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-slate-400">
              <span className="text-cyan-300">● Start</span>
              <span className="text-emerald-400">● Goal / Final Path</span>
              <span className="text-blue-400">● Visited</span>
              <span className="text-amber-400">● Frontier</span>
              <span className="text-rose-400">-- Blocked</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="mb-2 font-bold text-cyan-300">Current Run ({result.algorithm})</div>
              <div className="grid grid-cols-2 gap-2 text-slate-300">
                <div>Reachable: {result.reachable ? 'YES' : 'NO'}</div>
                <div>
                  Step: {stepIndex} / {result.visitedOrder.length}
                </div>
                <div>Nodes Explored: {result.nodesExplored}</div>
                <div>Path Cost: {result.pathCost.toFixed(1)}m</div>
                <div className="col-span-2">
                  Execution Time: {result.executionTimeMs.toFixed(4)} ms
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="mb-2 font-bold text-emerald-300">
                Live Comparison: Dijkstra vs A* Search
              </div>
              <table className="w-full text-left text-[11px] text-slate-300">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1">Metric</th>
                    <th className="py-1">Dijkstra</th>
                    <th className="py-1">A* (Euclidean)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-1">Path Cost</td>
                    <td className="font-mono-telemetry">{comparison.dijkstra.pathCost}m</td>
                    <td className="font-mono-telemetry">{comparison.astar.pathCost}m</td>
                  </tr>
                  <tr>
                    <td className="py-1">Nodes Explored</td>
                    <td className="font-mono-telemetry">{comparison.dijkstra.nodesExplored}</td>
                    <td className="font-mono-telemetry">{comparison.astar.nodesExplored}</td>
                  </tr>
                  <tr>
                    <td className="py-1">Time (ms)</td>
                    <td className="font-mono-telemetry">
                      {comparison.dijkstra.executionTimeMs.toFixed(4)}
                    </td>
                    <td className="font-mono-telemetry">
                      {comparison.astar.executionTimeMs.toFixed(4)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-[10px] text-slate-500">
                A* uses an admissible Euclidean heuristic and guarantees the same optimal path cost
                as Dijkstra while typically exploring fewer nodes.
              </p>
            </div>
          </div>
        </div>
        <JavaOptimizationLabSection />
        <AiTrainingLabSection />
      </div>
    </div>
  );
}
