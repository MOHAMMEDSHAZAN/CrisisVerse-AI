import { Suspense, lazy, useEffect, useState } from 'react';
import { CinematicStartup } from '@/components/common/CinematicStartup';
import { MissionOutcomeModal } from '@/components/hud/MissionOutcomeModal';
import { TacticalHud } from '@/components/hud/TacticalHud';
import { TutorialOverlay } from '@/components/hud/TutorialOverlay';
import { MainMenu } from '@/components/menu/MainMenu';
import { CampaignModal } from '@/components/modals/CampaignModal';
import { ChampionshipModal } from '@/components/modals/ChampionshipModal';
import { SandboxModal } from '@/components/modals/SandboxModal';
import { AuthModal } from '@/features/auth/AuthModal';
import { SessionExpiredDialog } from '@/features/auth/SessionExpiredDialog';
import { TacticalLoadingScreen } from '@/components/common/TacticalLoadingScreen';
import { isStaticDemoRuntime } from '@/hooks/useBackendHealth';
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
const VehicleGarageModal = lazy(() =>
  import('@/components/modals/VehicleGarageModal').then((m) => ({
    default: m.VehicleGarageModal,
  })),
);
const AiLabHubModal = lazy(() =>
  import('@/components/modals/AiLabHubModal').then((m) => ({
    default: m.AiLabHubModal,
  })),
);

export function App() {
  const screen = useAppStore((s) => s.screen);
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const settings = useAppStore((s) => s.settings);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const [startupDone, setStartupDone] = useState(false);

  useEffect(() => {
    if (!isStaticDemoRuntime()) {
      void restoreSession();
    }
  }, [restoreSession]);

  return (
    <>
      {!startupDone && (
        <CinematicStartup
          reducedMotion={settings.reducedMotion}
          onComplete={() => setStartupDone(true)}
        />
      )}
      {screen === 'MENU' ? (
        <MainMenu />
      ) : screen === 'BENGALURU_TWIN' ? (
        <Suspense fallback={<TacticalLoadingScreen label="Loading Bengaluru 3D Digital Twin..." />}>
          <BengaluruDigitalTwinView />
        </Suspense>
      ) : (
        <main className="relative h-screen w-screen overflow-hidden bg-[#070b14]">
          <Suspense fallback={<TacticalLoadingScreen label="Initializing 3D Digital Twin..." />}>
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
        {modal === 'GARAGE' && <VehicleGarageModal onClose={() => setModal(null)} />}
        {modal === 'AI_LAB' && (
          <AiLabHubModal onOpenModal={(m) => setModal(m)} onClose={() => setModal(null)} />
        )}
      </Suspense>
    </>
  );
}

export default App;
