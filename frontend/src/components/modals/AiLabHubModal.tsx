import { Activity, Brain, Cpu, GitBranch, History, Layers, Swords, X } from 'lucide-react';
import type { AppModal } from '@/store/useAppStore';

interface AiLabHubModalProps {
  onOpenModal: (modal: AppModal) => void;
  onClose: () => void;
}

const LAB_TOOLS: Array<{
  modal: AppModal;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    modal: 'ALGO_LAB',
    title: 'Routing & Dispatch Algorithms',
    subtitle: 'Compare fastest-route search, team assignment & supply optimization',
    badge: 'DSA',
  },
  {
    modal: 'BUTTERFLY',
    title: 'Cascading Impact Explorer',
    subtitle: 'Inspect cause-and-effect chains across power, water & hospitals',
    badge: 'CAUSAL',
  },
  {
    modal: 'REPLAY',
    title: 'Saved Moments & Replay',
    subtitle: 'Scrub mission timeline checkpoints & deterministic state hashes',
    badge: 'REPLAY',
  },
  {
    modal: 'TIMELINES',
    title: 'Alternate Timelines',
    subtitle: 'Branch from any saved moment to test counterfactual decisions',
    badge: 'BRANCH',
  },
  {
    modal: 'TRAINING_ARENA',
    title: 'AI Training Arena',
    subtitle: 'Human vs AI 12-node head-to-head and spectator evaluation',
    badge: 'RL ARENA',
  },
  {
    modal: 'XAI_LAB',
    title: 'Explainable AI Decisions',
    subtitle: 'Feature attribution, counterfactuals & heuristic fallback audits',
    badge: 'XAI',
  },
  {
    modal: 'ADVANCED_AI_LAB',
    title: 'GNN, MARL & Forecasting Lab',
    subtitle: 'Experimental graph scoring, multi-agent coordination & GRU forecasts',
    badge: 'RESEARCH',
  },
  {
    modal: 'SPATIAL_LAB',
    title: 'PostGIS Spatial Intelligence',
    subtitle: 'Geospatial radius queries & hospital coverage analysis',
    badge: 'GIS',
  },
];

export function AiLabHubModal({ onOpenModal, onClose }: AiLabHubModalProps) {
  const renderIcon = (badge: string) => {
    const cls = 'h-4 w-4 text-[#22C5E5]';
    if (badge === 'CAUSAL') return <GitBranch className={cls} />;
    if (badge === 'REPLAY') return <History className={cls} />;
    if (badge === 'RL ARENA') return <Swords className={cls} />;
    if (badge === 'XAI') return <Brain className={cls} />;
    if (badge === 'RESEARCH') return <Activity className={cls} />;
    if (badge === 'GIS') return <Layers className={cls} />;
    return <Cpu className={cls} />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-[#22C5E5]/30 bg-[#0B1120] p-5 text-[#F2F5F9] shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold tracking-wide uppercase">Research &amp; AI Lab</h2>
            <p className="text-xs text-slate-400">
              Optional engineering, optimization, causal analysis, and AI evaluation tools
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Lab Hub"
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#182638] text-slate-300 hover:border-[#22C5E5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {LAB_TOOLS.map((tool) => (
            <button
              key={tool.modal}
              type="button"
              onClick={() => onOpenModal(tool.modal)}
              className="flex min-h-[68px] cursor-pointer items-start gap-3 rounded-xl border border-slate-800 bg-[#182638]/60 p-3 text-left transition hover:border-[#22C5E5]"
            >
              <div className="mt-0.5 rounded-lg border border-[#22C5E5]/30 bg-[#0B1120] p-2">
                {renderIcon(tool.badge)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-[#F2F5F9]">{tool.title}</span>
                  <span className="rounded bg-[#22C5E5]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#22C5E5]">
                    {tool.badge}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{tool.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
