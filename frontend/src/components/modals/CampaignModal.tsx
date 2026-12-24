import { useEffect, useState } from 'react';
import { CAMPAIGN_MISSIONS } from '@sim/index';
import { CheckCircle2, Lock, Play, Server, X } from 'lucide-react';
import {
  type CampaignMissionCatalogView,
  type CampaignProgressItemView,
  missionSessionManager,
} from '@/services/missionSessionManager';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function CampaignModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const setScreen = useAppStore((s) => s.setScreen);
  const settings = useAppStore((s) => s.settings);
  const authMode = useAuthStore((s) => s.mode);
  const campaignProgress = useSimulationStore((s) => s.campaignProgress);
  const startNewMission = useSimulationStore((s) => s.startNewMission);
  const setActiveServerSession = useSimulationStore((s) => s.setActiveServerSession);

  const [serverCatalog, setServerCatalog] = useState<CampaignMissionCatalogView[]>([]);
  const [serverProgress, setServerProgress] = useState<Record<string, CampaignProgressItemView>>(
    {},
  );
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    if (modal !== 'CAMPAIGN') return;
    void missionSessionManager
      .getCatalog()
      .then((cat) => {
        setBanner(null);
        setServerCatalog(cat);
      })
      .catch(() => {});
    if (authMode === 'AUTHENTICATED') {
      void missionSessionManager
        .getProgress()
        .then((items) => {
          const map: Record<string, CampaignProgressItemView> = {};
          for (const it of items) map[it.missionId] = it;
          setServerProgress(map);
        })
        .catch(() => {});
    } else {
      void Promise.resolve().then(() => setServerProgress({}));
    }
  }, [modal, authMode]);

  if (modal !== 'CAMPAIGN') return null;

  const launch = async (missionId: string, difficulty: string) => {
    setLaunchingId(missionId);
    setBanner(null);
    if (authMode === 'AUTHENTICATED') {
      try {
        const session = await missionSessionManager.createAndStartSession(
          missionId,
          'CAMPAIGN',
          difficulty,
        );
        setActiveServerSession(session.id, session.seed);
        startNewMission({
          missionId,
          seed: session.seed,
          floodIntensity: settings.floodIntensity,
        });
        setModal(null);
        setScreen('GAME');
        setLaunchingId(null);
        return;
      } catch {
        setBanner('Server session unavailable or prerequisite locked; launching local simulation.');
      }
    }
    setActiveServerSession(null, null);
    startNewMission({ missionId, floodIntensity: settings.floodIntensity });
    setModal(null);
    setScreen('GAME');
    setLaunchingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Campaign Missions</h2>
            <p className="text-xs text-slate-400">
              Select a playable disaster response operation. All 5 missions are locally playable.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3">
          {banner && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              {banner}
            </div>
          )}
          {CAMPAIGN_MISSIONS.map((m) => {
            const record = campaignProgress[m.id];
            const srvProg = serverProgress[m.id];
            const srvCat = serverCatalog.find((c) => c.id === m.id);
            const serverLocked = authMode === 'AUTHENTICATED' && srvProg && !srvProg.unlocked;
            return (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                      {m.missionCode}
                    </span>
                    <span className="text-sm font-bold text-white">{m.title}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        m.difficulty === 'EXTREME'
                          ? 'bg-rose-500/20 text-rose-300'
                          : m.difficulty === 'HARD'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {m.difficulty}
                    </span>
                    {srvCat && (
                      <span className="flex items-center gap-1 text-[10px] text-cyan-400">
                        <Server className="h-3 w-3" /> v{srvCat.scenarioVersion}
                      </span>
                    )}
                    {record?.completed && (
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Local {record.bestGrade} ({record.bestScore} pts)
                      </span>
                    )}
                    {srvProg?.completed && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                        Server Reported: {srvProg.bestReportedScore} pts
                      </span>
                    )}
                    {serverLocked && (
                      <span className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Lock className="h-3 w-3" /> Server Prerequisite Locked
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{m.description}</p>
                </div>

                <button
                  type="button"
                  disabled={launchingId === m.id}
                  onClick={() => void launch(m.id, m.difficulty)}
                  className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {launchingId === m.id ? 'Starting...' : 'Deploy'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
