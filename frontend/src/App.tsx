import { Suspense, lazy, useEffect } from 'react';
import { MissionOutcomeModal } from '@/components/hud/MissionOutcomeModal';
import { TacticalHud } from '@/components/hud/TacticalHud';
import { TutorialOverlay } from '@/components/hud/TutorialOverlay';
import { MainMenu } from '@/components/menu/MainMenu';
import { CampaignModal } from '@/components/modals/CampaignModal';
import { ChampionshipModal } from '@/components/modals/ChampionshipModal';
import { SandboxModal } from '@/components/modals/SandboxModal';
import { AuthModal } from '@/features/auth/AuthModal';
import { SessionExpiredDialog } from '@/features/auth/SessionExpiredDialog';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

const DigitalTwinCanvas = lazy(() => import('@/components/scene/DigitalTwinCanvas'));
const SecuritySessionsModal = lazy(() =>
  import('@/features/auth/SecuritySessionsModal').then((m) => ({
    default: m.SecuritySessionsModal,
  })),
);
const TrainingArenaModal = lazy(() =>
  import('@/features/championship/TrainingArenaModal').then((m) => ({
    default: m.TrainingArenaModal,
  })),
);
const ExplainableAiModal = lazy(() =>
  import('@/features/explainability/ExplainableAiModal').then((m) => ({
    default: m.ExplainableAiModal,
  })),
);
const BengaluruDigitalTwinView = lazy(() =>
  import('@/features/bengaluru/BengaluruDigitalTwinView').then((m) => ({
    default: m.BengaluruDigitalTwinView,
  })),
);
const AdvancedAiLabModal = lazy(() =>
  import('@/features/advanced-ai/AdvancedAiLabModal').then((m) => ({
    default: m.AdvancedAiLabModal,
  })),
);
const MultiplayerModal = lazy(() =>
  import('@/features/multiplayer/MultiplayerModal').then((m) => ({
    default: m.MultiplayerModal,
  })),
);
const AlgorithmLabModal = lazy(() =>
  import('@/components/modals/AlgorithmLabModal').then((m) => ({ default: m.AlgorithmLabModal })),
);
const ButterflyEffectModal = lazy(() =>
  import('@/components/modals/ButterflyEffectModal').then((m) => ({
    default: m.ButterflyEffectModal,
  })),
);
const ReplayModal = lazy(() =>
  import('@/components/modals/ReplayModal').then((m) => ({ default: m.ReplayModal })),
);
const AlternateTimelinesModal = lazy(() =>
  import('@/components/modals/AlternateTimelinesModal').then((m) => ({
    default: m.AlternateTimelinesModal,
  })),
);
const TournamentModal = lazy(() =>
  import('@/components/modals/TournamentModal').then((m) => ({ default: m.TournamentModal })),
);
const DecisionCoachModal = lazy(() =>
  import('@/components/modals/DecisionCoachModal').then((m) => ({
    default: m.DecisionCoachModal,
  })),
);
const PlayerDashboardModal = lazy(() =>
  import('@/features/profile/PlayerDashboardModal').then((m) => ({
    default: m.PlayerDashboardModal,
  })),
);
const CloudSavesModal = lazy(() =>
  import('@/features/cloud-saves/CloudSavesModal').then((m) => ({
    default: m.CloudSavesModal,
  })),
);
const CloudReplayLibraryModal = lazy(() =>
  import('@/features/replays/CloudReplayLibraryModal').then((m) => ({
    default: m.CloudReplayLibraryModal,
  })),
);
const CloudTimelineLibraryModal = lazy(() =>
  import('@/features/timelines/CloudTimelineLibraryModal').then((m) => ({
    default: m.CloudTimelineLibraryModal,
  })),
);
const SpatialIntelligenceLabModal = lazy(() =>
  import('@/features/spatial/SpatialIntelligenceLabModal').then((m) => ({
    default: m.SpatialIntelligenceLabModal,
  })),
);

export function App() {
  const screen = useAppStore((s) => s.screen);
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const restoreSession = useAuthStore((s) => s.restoreSession);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  return (
    <>
      {screen === 'MENU' ? (
        <MainMenu />
      ) : screen === 'BENGALURU_TWIN' ? (
        <Suspense
          fallback={
            <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-xs text-slate-400">
              Loading Bengaluru 3D Digital Twin...
            </div>
          }
        >
          <BengaluruDigitalTwinView />
        </Suspense>
      ) : (
        <main className="relative h-screen w-screen overflow-hidden bg-[#070b14]">
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#070b14] text-sm font-semibold text-cyan-300">
                Initializing 3D Digital Twin...
              </div>
            }
          >
            <DigitalTwinCanvas />
          </Suspense>
          <TacticalHud />
          <TutorialOverlay />
          <MissionOutcomeModal />
        </main>
      )}
      <CampaignModal />
      <Suspense fallback={null}>
        <AdvancedAiLabModal />
        <MultiplayerModal />
      </Suspense>
      <SandboxModal />
      <ChampionshipModal />
      <AuthModal open={modal === 'AUTH'} onClose={() => setModal(null)} />
      <SessionExpiredDialog onReauthenticate={() => setModal('AUTH')} />
      <Suspense fallback={null}>
        <AlgorithmLabModal />
        <ButterflyEffectModal />
        <ReplayModal />
        <AlternateTimelinesModal />
        <TournamentModal />
        <DecisionCoachModal />
        <PlayerDashboardModal />
        <CloudSavesModal />
        <CloudReplayLibraryModal />
        <CloudTimelineLibraryModal />
        <SpatialIntelligenceLabModal />
        <SecuritySessionsModal />
        <TrainingArenaModal />
        <ExplainableAiModal />
      </Suspense>
    </>
  );
}

export default App;
