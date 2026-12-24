import { useState } from 'react';
import { Cpu, Play } from 'lucide-react';
import { ApiError } from '@/api/apiClient';
import {
  type AssignCompareViewDto,
  type MaxFlowResultDto,
  type RouteCompareViewDto,
  type SuppliesCompareViewDto,
  optimizationApiClient,
} from '@/api/optimizationApiClient';
import { adaptGameStateToGraphDto } from '@/services/optimizationAdapter';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';

type LabTab = 'ROUTE_COMPARE' | 'HUNGARIAN' | 'MAX_FLOW' | 'KNAPSACK' | 'SPATIAL' | 'COMPLEXITY';

export function JavaOptimizationLabSection() {
  const authMode = useAuthStore((s) => s.mode);
  const gameState = useSimulationStore((s) => s.gameState);
  const [tab, setTab] = useState<LabTab>('ROUTE_COMPARE');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const [routeCompare, setRouteCompare] = useState<RouteCompareViewDto | null>(null);
  const [assignCompare, setAssignCompare] = useState<AssignCompareViewDto | null>(null);
  const [flowResult, setFlowResult] = useState<MaxFlowResultDto | null>(null);
  const [knapsackResult, setKnapsackResult] = useState<SuppliesCompareViewDto | null>(null);
  const [spatialResult, setSpatialResult] = useState<Record<string, unknown> | null>(null);

  const runJavaLab = async () => {
    if (authMode !== 'AUTHENTICATED') {
      setError('Sign in to execute algorithms on the Java Spring Boot optimization engine.');
      return;
    }
    setLoading(true);
    setError(null);
    const t0 = performance.now();
    try {
      if (tab === 'ROUTE_COMPARE') {
        const graph = adaptGameStateToGraphDto(gameState);
        if (!graph) {
          setError('No active city graph loaded.');
          return;
        }
        const res = await optimizationApiClient.compareRoutes({
          graph,
          sourceNodeId: 'N_0_0',
          targetNodeId: 'N_5_5',
          vehicleType: 'AMBULANCE',
        });
        setRouteCompare(res.result);
      } else if (tab === 'HUNGARIAN') {
        const res = await optimizationApiClient.assign({
          vehicleIds: ['AMB-1', 'RES-1', 'FIRE-1'],
          taskIds: ['TASK-1', 'TASK-2', 'TASK-3'],
          costMatrix: [
            [12, 28, 18],
            [14, 10, 22],
            [30, 19, 9],
          ],
          includeGreedyComparison: true,
        });
        setAssignCompare(res.result);
      } else if (tab === 'MAX_FLOW') {
        const res = await optimizationApiClient.evacuationFlow({
          nodeIds: ['S', 'A', 'B', 'T'],
          edges: [
            { id: 'f1', from: 'S', to: 'A', capacity: 12 },
            { id: 'f2', from: 'S', to: 'B', capacity: 10 },
            { id: 'f3', from: 'A', to: 'T', capacity: 7 },
            { id: 'f4', from: 'B', to: 'T', capacity: 8 },
          ],
          sourceNode: 'S',
          sinkNode: 'T',
          totalDemand: 22,
        });
        setFlowResult(res.result);
      } else if (tab === 'KNAPSACK') {
        const res = await optimizationApiClient.allocateSupplies({
          packages: [
            { id: 'p1', name: 'Water', weight: 10, utilityValue: 60 },
            { id: 'p2', name: 'MedKit', weight: 20, utilityValue: 100 },
            { id: 'p3', name: 'Food', weight: 30, utilityValue: 120 },
          ],
          capacity: 50,
          includeGreedyComparison: true,
        });
        setKnapsackResult(res.result);
      } else if (tab === 'SPATIAL') {
        const res = await optimizationApiClient.nearestFacilities({
          facilities: [
            { id: 'H1', type: 'HOSPITAL', x: 100, y: 100, operational: true },
            { id: 'H2', type: 'HOSPITAL', x: 400, y: 350, operational: true },
            { id: 'S1', type: 'SHELTER', x: 250, y: 200, operational: true },
          ],
          queryX: 120,
          queryY: 95,
          k: 2,
          requiredType: 'HOSPITAL',
          operationalOnly: true,
          compareBruteForce: true,
        });
        setSpatialResult(res.result);
      }
      setLatencyMs(Math.round(performance.now() - t0));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Java optimization call failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-cyan-500/30 bg-slate-950/80 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-cyan-300">
          <Cpu className="h-4 w-4" />
          <span>JAVA 21 OPTIMIZATION ENGINE LAB</span>
          {latencyMs !== null && (
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
              API Latency: {latencyMs} ms
            </span>
          )}
        </div>
        {tab !== 'COMPLEXITY' && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void runJavaLab()}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
          >
            <Play className="h-3 w-3 fill-current" />
            {loading ? 'Running...' : 'Run on Java Backend'}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['ROUTE_COMPARE', 'Dijkstra vs A*'],
            ['HUNGARIAN', 'Hungarian vs Greedy'],
            ['MAX_FLOW', 'Dinic Max Flow'],
            ['KNAPSACK', '0/1 Knapsack DP'],
            ['SPATIAL', 'K-D Tree 2D'],
            ['COMPLEXITY', 'Complexity Ref'],
          ] as Array<[LabTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold ${
              tab === id ? 'bg-cyan-500/20 text-cyan-200' : 'bg-slate-900 text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-rose-200">
          {error}
        </div>
      )}

      {tab === 'ROUTE_COMPARE' && routeCompare && (
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
          <div>
            <div className="font-semibold text-white">Dijkstra (JAVA BACKEND)</div>
            <div>Cost: {routeCompare.dijkstra.totalCost.toFixed(2)}</div>
            <div>Explored: {routeCompare.dijkstra.exploredNodes} nodes</div>
            <div>Exec: {(routeCompare.dijkstra.executionTimeNanos / 1e6).toFixed(3)} ms</div>
          </div>
          <div>
            <div className="font-semibold text-cyan-300">A* Search (JAVA BACKEND)</div>
            <div>Cost: {routeCompare.aStar.totalCost.toFixed(2)}</div>
            <div>Explored: {routeCompare.aStar.exploredNodes} nodes</div>
            <div>Parity: {routeCompare.equalOptimalCost ? 'EXACT MATCH' : 'DIFF'}</div>
          </div>
        </div>
      )}

      {tab === 'HUNGARIAN' && assignCompare && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
          <div className="font-semibold text-white">
            Hungarian Total Cost: {assignCompare.hungarian.totalCost} | Greedy:{' '}
            {assignCompare.greedy?.totalCost ?? '—'} (Savings: {assignCompare.costSavings})
          </div>
          <div className="mt-1 text-slate-400">
            {assignCompare.hungarian.assignments
              .map((a) => `${a.vehicleId}->${a.taskId} (${a.cost})`)
              .join(' · ')}
          </div>
        </div>
      )}

      {tab === 'MAX_FLOW' && flowResult && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
          <div className="font-semibold text-white">
            Max Evacuation Flow: {flowResult.maxFlow} / {flowResult.totalSourceDemand} (Unallocated:{' '}
            {flowResult.unallocatedDemand})
          </div>
          <div className="mt-1 text-amber-300">
            Min-Cut Bottlenecks:{' '}
            {flowResult.bottleneckCutEdges
              .map((e) => `${e.from}->${e.to} (${e.capacity})`)
              .join(', ')}
          </div>
        </div>
      )}

      {tab === 'KNAPSACK' && knapsackResult && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
          <div className="font-semibold text-white">
            0/1 Knapsack Optimal Utility: {knapsackResult.dynamicProgramming.totalUtilityValue} |
            Greedy: {knapsackResult.greedy?.totalUtilityValue ?? '—'} (Gain: +
            {knapsackResult.utilityGain})
          </div>
          <div className="mt-1 text-slate-400">
            Selected:{' '}
            {knapsackResult.dynamicProgramming.selectedPackages.map((p) => p.name).join(', ')}
          </div>
        </div>
      )}

      {tab === 'SPATIAL' && spatialResult && (
        <pre className="max-h-40 overflow-auto rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[10px] text-cyan-200">
          {JSON.stringify(spatialResult, null, 2)}
        </pre>
      )}

      {tab === 'COMPLEXITY' && (
        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
          <div>Dijkstra / A*: O((V + E) log V)</div>
          <div>BFS / DFS: O(V + E)</div>
          <div>Hungarian: O(n^3)</div>
          <div>Dinic Max Flow: O(V^2 * E)</div>
          <div>0/1 Knapsack DP: O(n * W)</div>
          <div>2D K-D Tree: O(log N) avg / O(N) worst</div>
        </div>
      )}
    </div>
  );
}
