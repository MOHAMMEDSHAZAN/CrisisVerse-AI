import { useState } from 'react';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  GitBranch,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest } from '@/api/apiClient';
import {
  buildArenaObservationDict,
  computeArenaActionMask,
  createArenaState,
} from '@/features/championship/trainingArenaEngine';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

interface DecisionExplanationData {
  decisionId: string;
  modelId: string;
  modelVersion: string;
  recommendationSource: string;
  fallbackUsed: boolean;
  selectedAction: {
    actionId: string;
    actionType: string;
    unitId: string;
    targetId: string;
    summary: string;
  };
  alternatives: Array<{
    actionId: string;
    actionType: string;
    heuristicScore?: number;
  }>;
  explanationMethod: string;
  compatibilityStatus: string;
  limitations: string[];
}

interface AttributionData {
  modelId: string;
  modelStatus: string;
  fallbackUsed: boolean;
  attributionMethod: string;
  contributions: Array<{
    featureGroup: string;
    normalizedContribution: number;
    actionChangedOnAblation: boolean;
  }>;
}

interface CounterfactualData {
  scenarioId: string;
  horizonSteps: number;
  branches: Record<
    string,
    {
      rescuedCount: number;
      evacuatedCount: number;
      casualtyCount: number;
      cumulativeReward: number;
    }
  >;
  educationalDisclaimer: string;
}

interface MonitoringData {
  inferenceRequests: number;
  heuristicFallbacks: number;
  medianInferenceMs: number;
  p95InferenceMs?: number;
}

const OFFLINE_DECISION: DecisionExplanationData = {
  decisionId: 'local-heuristic-preview',
  modelId: 'heuristic-urgency-dispatch-v1',
  modelVersion: '1.0.0',
  recommendationSource: 'LOCAL_HEURISTIC_OFFLINE_PREVIEW',
  fallbackUsed: true,
  selectedAction: {
    actionId: 'act-evac-1',
    actionType: 'EVACUATE',
    unitId: 'res-1',
    targetId: 'flood-1',
    summary: 'Urgency/distance rule prioritized flood-1 (severity=0.85, civilians=18).',
  },
  alternatives: [
    { actionId: 'act-evac-1', actionType: 'EVACUATE', heuristicScore: 7.42 },
    { actionId: 'act-disp-2', actionType: 'DISPATCH_UNIT', heuristicScore: 4.18 },
  ],
  explanationMethod: 'DETERMINISTIC_RULE_DECOMPOSITION',
  compatibilityStatus: 'COMPATIBLE_WITH_36_NODE_AND_12_NODE',
  limitations: [
    'Sign in with live backend + AI engine to inspect live API attributions and counterfactuals.',
  ],
};

export function ExplainableAiModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);

  const [decision, setDecision] = useState<DecisionExplanationData>(OFFLINE_DECISION);
  const [attribution, setAttribution] = useState<AttributionData | null>(null);
  const [counterfactual, setCounterfactual] = useState<CounterfactualData | null>(null);
  const [monitoring, setMonitoring] = useState<MonitoringData | null>(null);
  const [loading, setLoading] = useState(false);

  if (modal !== 'XAI_LAB') return null;

  const runLiveInspection = async () => {
    setLoading(true);
    try {
      if (authMode !== 'AUTHENTICATED') {
        setDecision(OFFLINE_DECISION);
        setAttribution({
          modelId: 'maskable-ppo-v1',
          modelStatus: 'NEURAL_MODEL_UNAVAILABLE',
          fallbackUsed: true,
          attributionMethod: 'OFFLINE_PREVIEW',
          contributions: [
            { featureGroup: 'tasks', normalizedContribution: 0.34, actionChangedOnAblation: true },
            {
              featureGroup: 'vehicles',
              normalizedContribution: 0.28,
              actionChangedOnAblation: true,
            },
            {
              featureGroup: 'disaster',
              normalizedContribution: 0.21,
              actionChangedOnAblation: false,
            },
            {
              featureGroup: 'operational',
              normalizedContribution: 0.17,
              actionChangedOnAblation: false,
            },
          ],
        });
        return;
      }

      const arenaState = createArenaState('operation-rising-waters', 2, 3001);
      const obsDict = buildArenaObservationDict(arenaState);
      const mask = computeArenaActionMask(arenaState);

      const [decResp, attrResp, cfResp, monResp] = await Promise.all([
        apiRequest<DecisionExplanationData>('/ai/explanations/decision', {
          method: 'POST',
          body: JSON.stringify({
            schemaVersion: '1.0',
            missionId: 'operation-rising-waters',
            tick: 12,
            seed: 3001,
            units: [
              { id: 'res-1', unitType: 'RESCUE', status: 'IDLE', x: 10, y: 15, fuelOrEnergy: 0.9 },
            ],
            hazards: [
              {
                id: 'flood-1',
                disasterType: 'FLOOD',
                severity: 0.85,
                x: 15,
                y: 20,
                civiliansAtRisk: 18,
              },
            ],
            shelters: [{ id: 'shelter-1', availableCapacity: 45, x: 5, y: 5 }],
            validActionMask: [
              {
                actionId: 'act-evac-1',
                actionType: 'EVACUATE',
                unitId: 'res-1',
                targetId: 'flood-1',
                permitted: true,
              },
              {
                actionId: 'act-hold',
                actionType: 'HOLD',
                unitId: 'res-1',
                targetId: 'res-1',
                permitted: true,
              },
            ],
          }),
        }),
        apiRequest<AttributionData>('/ai/explanations/attribution', {
          method: 'POST',
          body: JSON.stringify({
            modelId: 'maskable-ppo-v1',
            observation: obsDict,
            actionMask: mask,
          }),
        }),
        apiRequest<CounterfactualData>('/ai/counterfactuals/evaluate', {
          method: 'POST',
          body: JSON.stringify({
            scenarioId: 'operation-rising-waters',
            difficultyLevel: 2,
            seed: 3001,
            initialActionId: 78,
            alternativeActionId: 0,
            horizonSteps: 12,
          }),
        }),
        apiRequest<MonitoringData>('/ai/monitoring/summary', { method: 'GET' }),
      ]);

      setDecision(decResp.data);
      setAttribution(attrResp.data);
      setCounterfactual(cfResp.data);
      setMonitoring(monResp.data);
    } catch {
      setDecision(OFFLINE_DECISION);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col gap-4 overflow-y-auto rounded-2xl border border-cyan-500/30 bg-slate-900 p-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                Explainable AI Intelligence Lab (Phase 7E)
              </h2>
              <p className="text-xs text-slate-400">
                Heuristic rule decomposition, grouped feature attribution, counterfactual branches,
                and model monitoring.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void runLiveInspection()}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? 'Analyzing...' : 'Inspect Decision & Attribution'}
            </button>
            <button
              type="button"
              aria-label="Close Explainable AI Lab"
              onClick={() => setModal(null)}
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-cyan-300">Selected Decision Explanation</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                {decision.recommendationSource}
              </span>
            </div>
            <p className="text-slate-200">{decision.selectedAction.summary}</p>
            <div className="mt-2 text-[11px] text-slate-400">
              Method: <code className="text-slate-200">{decision.explanationMethod}</code> ·
              Compatibility: <code className="text-slate-200">{decision.compatibilityStatus}</code>
            </div>
            <div className="mt-2 space-y-1">
              <div className="text-[11px] font-semibold text-slate-300">Valid Alternatives</div>
              {decision.alternatives.map((alt) => (
                <div
                  key={alt.actionId}
                  className="flex justify-between rounded bg-slate-900 px-2 py-1 text-[11px]"
                >
                  <span className="font-mono text-cyan-200">
                    {alt.actionId} ({alt.actionType})
                  </span>
                  <span className="text-slate-400">score={alt.heuristicScore ?? '—'}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
                <BarChart3 className="h-4 w-4" /> Grouped Feature Attribution
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {attribution?.modelStatus ?? 'Click Inspect'}
              </span>
            </div>
            {attribution ? (
              <div className="space-y-1.5">
                {attribution.contributions.slice(0, 5).map((c) => (
                  <div key={c.featureGroup} className="space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-300">{c.featureGroup}</span>
                      <span className="font-mono text-cyan-300">
                        {(c.normalizedContribution * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                      <div
                        className="h-full bg-cyan-400"
                        style={{ width: `${Math.min(100, c.normalizedContribution * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">
                Run inspection to compute mask-preserving grouped feature ablation across disaster,
                population, vehicle, and task tensors.
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-emerald-300">
              <GitBranch className="h-4 w-4" /> Counterfactual Simulation Branches
            </div>
            {counterfactual && Object.keys(counterfactual.branches).length > 0 ? (
              <div className="space-y-1 text-[11px]">
                {Object.entries(counterfactual.branches).map(([name, b]) => (
                  <div key={name} className="flex justify-between rounded bg-slate-900 px-2 py-1">
                    <span className="font-mono text-cyan-200">{name}</span>
                    <span className="text-slate-300">
                      rescued={b.rescuedCount} · casualties={b.casualtyCount} · R=
                      {b.cumulativeReward}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">
                Evaluates isolated 12-step MDP branches comparing WAIT, Greedy, Strategic, and
                alternative dispatch actions under identical seeds.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-amber-300">
              <Activity className="h-4 w-4" /> Model Card & Monitoring Summary
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="rounded bg-slate-900 p-2">
                <div className="text-slate-400">Inference Reqs</div>
                <div className="font-bold text-white">{monitoring?.inferenceRequests ?? 0}</div>
              </div>
              <div className="rounded bg-slate-900 p-2">
                <div className="text-slate-400">Fallbacks</div>
                <div className="font-bold text-amber-300">
                  {monitoring?.heuristicFallbacks ?? 0}
                </div>
              </div>
              <div className="rounded bg-slate-900 p-2">
                <div className="text-slate-400">Median ms</div>
                <div className="font-bold text-cyan-300">{monitoring?.medianInferenceMs ?? 0}</div>
              </div>
            </div>
            <div className="mt-2 flex items-start gap-1.5 text-[10px] text-slate-400">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Active default policy: heuristic-urgency-dispatch-v1. Phase 7D 50k MaskablePPO is
                restricted to the 12-node Training Arena and not approved for real-world dispatch.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
