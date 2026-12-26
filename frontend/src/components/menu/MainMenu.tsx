import { Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cloud,
  Cpu,
  GitBranch,
  GraduationCap,
  History,
  Layers,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Sliders,
  Swords,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ConnectionBadge } from '@/components/common/ConnectionBadge';
import { InfrastructureStatusSection } from '@/components/common/InfrastructureStatusSection';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';
import type { GraphicsQuality, OptimizationExecutionMode } from '@/services/saveManager';
import type { ExperienceLevel } from '@/styles/designTokens';

const MenuBackdropCanvas = lazy(() => import('./MenuBackdropCanvas'));

export function MainMenu() {
  const setScreen = useAppStore((s) => s.setScreen);
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const hasSaveAvailable = useSimulationStore((s) => s.hasSaveAvailable);
  const refreshSaveAvailability = useSimulationStore((s) => s.refreshSaveAvailability);
  const startNewMission = useSimulationStore((s) => s.startNewMission);
  const continueSavedMission = useSimulationStore((s) => s.continueSavedMission);

  const authMode = useAuthStore((s) => s.mode);
  const account = useAuthStore((s) => s.account);
  const logout = useAuthStore((s) => s.logout);
  const health = useBackendHealth();

  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  useEffect(() => {
    refreshSaveAvailability();
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [refreshSaveAvailability]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted environments
    }
  };

  const handleStartMission = (withTutorial: boolean) => {
    startNewMission({
      floodIntensity: settings.floodIntensity,
      withTutorial,
    });
    setScreen('GAME');
  };

  const handleContinueMission = () => {
    if (continueSavedMission()) {
      setScreen('GAME');
    }
  };

  return (
    <div className="relative flex h-screen w-screen flex-col justify-between overflow-hidden bg-[#070b14] p-6 md:p-10">
      <Suspense fallback={null}>
        <MenuBackdropCanvas />
      </Suspense>

      {/* Top Utility Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>LOCAL SIMULATION ENGINE READY</span>
          </div>
          <ConnectionBadge health={health} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {authMode === 'AUTHENTICATED' && account ? (
            <>
              <button
                type="button"
                onClick={() => setModal('PROFILE')}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/60 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/60"
              >
                <User className="h-3.5 w-3.5" />
                <span>{account.displayName}</span>
              </button>
              <button
                type="button"
                onClick={() => setModal('CLOUD_SAVES')}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50"
              >
                <Cloud className="h-3.5 w-3.5 text-cyan-400" />
                <span>Cloud Saves</span>
              </button>
              <button
                type="button"
                onClick={() => setModal('CLOUD_REPLAYS')}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50"
              >
                <History className="h-3.5 w-3.5 text-emerald-400" />
                <span>Replays</span>
              </button>
              <button
                type="button"
                onClick={() => setModal('CLOUD_TIMELINES')}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50"
              >
                <GitBranch className="h-3.5 w-3.5 text-amber-400" />
                <span>Timelines</span>
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                title="Sign Out"
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/30 bg-slate-900/90 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-950/40"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setModal('AUTH')}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In / Register (Guest Mode)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            title={settings.soundEnabled ? 'Mute Audio' : 'Enable Audio'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-500" />
            )}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Primary Gaming Lobby Navigation */}
      <nav
        aria-label="Lobby navigation"
        className="relative z-10 mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120]/85 p-1.5 text-xs"
      >
        {(
          [
            { label: 'PLAY', action: () => handleStartMission(false) },
            { label: 'CAMPAIGN', action: () => setModal('CAMPAIGN') },
            { label: 'MULTIPLAYER', action: () => setModal('MULTIPLAYER') },
            { label: 'GARAGE', action: () => setModal('GARAGE') },
            { label: 'ACHIEVEMENTS', action: () => setModal('PROGRESSION') },
            { label: 'AI LAB', action: () => setModal('AI_LAB') },
            { label: 'SETTINGS', action: () => setModal('SETTINGS') },
          ] as const
        ).map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.action}
            className="min-h-[40px] cursor-pointer rounded-lg px-3 py-1.5 font-bold tracking-wider text-slate-200 transition hover:bg-[#182638] hover:text-[#22C5E5]"
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <div className="relative z-10 my-auto flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <motion.div
          initial={{ opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-xl"
        >
          <div className="mb-3 inline-flex items-center gap-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
            <Activity className="h-4 w-4" />
            CRISISVERSE AI — TACTICAL RESCUE
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white md:text-5xl">
            CRISIS<span className="text-cyan-400">VERSE</span> AI
          </h1>
          <p className="mt-2 text-base font-medium text-cyan-200/90">
            Play to Save Lives. Think to Change the World.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Command emergency response units across a fictional Bengaluru-inspired urban digital
            twin. Coordinate rescues, navigate flooded corridors, and protect communities in{' '}
            <span className="text-slate-200">Operation Rising Waters</span>.
          </p>

          {/* Primary Menu Actions */}
          <div className="mt-7 flex w-full max-w-sm flex-col gap-2.5">
            <button
              type="button"
              onClick={() => handleStartMission(false)}
              className="flex cursor-pointer items-center justify-between rounded-xl bg-cyan-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-cyan-400"
            >
              <span className="flex items-center gap-2.5">
                <Play className="h-4 w-4 fill-current" />
                Start Mission: Operation Rising Waters
              </span>
              <span className="text-xs font-semibold opacity-75">CAMPAIGN</span>
            </button>

            <button
              type="button"
              onClick={() => setScreen('BENGALURU_TWIN')}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-5 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <span className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-emerald-400" />
                Bengaluru 3D Digital Twin
              </span>
              <span className="text-[11px] font-semibold text-emerald-300">INDIRANAGAR</span>
            </button>

            <button
              type="button"
              disabled={!hasSaveAvailable}
              onClick={handleContinueMission}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-500/50 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span className="flex items-center gap-2.5">
                <RotateCcw className="h-4 w-4 text-emerald-400" />
                Continue Mission
              </span>
              <span className="text-[11px] text-slate-400">
                {hasSaveAvailable ? 'SAVED' : 'NO SAVE'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleStartMission(true)}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-500/50 hover:bg-slate-800"
            >
              <span className="flex items-center gap-2.5">
                <GraduationCap className="h-4 w-4 text-amber-400" />
                Training Mode
              </span>
              <span className="text-[11px] text-slate-400">INTERACTIVE TUTORIAL</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModal('CAMPAIGN')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/85 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:border-cyan-500/50 hover:bg-slate-800"
              >
                <Layers className="h-4 w-4 text-cyan-400" />
                Campaign (5 Missions)
              </button>
              <button
                type="button"
                onClick={() => setModal('SANDBOX')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/85 px-4 py-2.5 text-xs font-semibold text-amber-200 hover:border-amber-500/50 hover:bg-slate-800"
              >
                <Sliders className="h-4 w-4 text-amber-400" />
                Sandbox Editor
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModal('CHAMPIONSHIP')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Swords className="h-4 w-4 text-cyan-400" />
                Human vs AI
              </button>
              <button
                type="button"
                onClick={() => setModal('TOURNAMENT')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
              >
                <BarChart3 className="h-4 w-4 text-emerald-400" />
                Agent Tournament
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModal('ADVANCED_AI_LAB')}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-purple-500/40 bg-purple-500/15 px-4 py-2.5 text-xs font-bold text-purple-200 hover:bg-purple-500/25"
            >
              <span className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-purple-300" />
                Advanced AI Lab
              </span>
              <span className="text-[10px] text-purple-300">GNN · MARL · FORECAST</span>
            </button>

            <button
              type="button"
              onClick={() => setModal('MULTIPLAYER')}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <span className="flex items-center gap-2">
                <Swords className="h-4 w-4 text-cyan-300" />
                Multiplayer Command
              </span>
              <span className="text-[10px] text-cyan-300">CO-OP · ELO · TOURNAMENT</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModal('REPLAY')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/85 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <History className="h-4 w-4 text-cyan-400" />
                Crisis Replay
              </button>
              <button
                type="button"
                onClick={() => setModal('PROGRESSION')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/85 px-3 py-2.5 text-xs font-semibold text-amber-200 hover:bg-slate-800"
              >
                <Award className="h-4 w-4 text-amber-400" />
                Achievements & Difficulty
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModal('ALGO_LAB')}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-slate-900/90 px-5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:bg-slate-800"
            >
              <span className="flex items-center gap-2.5">
                <Cpu className="h-4 w-4 text-cyan-400" />
                Algorithm Visualization Lab
              </span>
              <span className="text-[10px] text-slate-400">DIJKSTRA · A* · BFS · DFS</span>
            </button>

            <button
              type="button"
              onClick={() => setModal('SPATIAL_LAB')}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-slate-900/90 px-5 py-2.5 text-xs font-semibold text-emerald-200 transition hover:border-emerald-500/50 hover:bg-slate-800"
            >
              <span className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-emerald-400" />
                Spatial Intelligence Lab
              </span>
              <span className="text-[10px] text-slate-400">POSTGIS · EPSG:4326</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModal('SETTINGS')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/85 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <Settings className="h-4 w-4 text-slate-400" />
                Settings
              </button>
              <button
                type="button"
                onClick={() => setModal('ABOUT')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/85 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <BookOpen className="h-4 w-4 text-slate-400" />
                About the Game
              </button>
            </div>
          </div>
        </motion.div>

        {/* Platform Capabilities Card */}
        <div className="w-full max-w-xs rounded-xl border border-slate-800 bg-slate-900/85 p-4 text-xs">
          <div className="mb-2 flex items-center justify-between font-bold tracking-wider text-slate-300 uppercase">
            <span>Platform Modules</span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
              v1.1.0 READY
            </span>
          </div>
          <ul className="space-y-2 text-slate-300">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>5-Mission Campaign + Bengaluru Twin</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Butterfly Effect, Replay &amp; Timelines</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Java 21 DSA, PostGIS &amp; Dual Redis</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>FastAPI AI, RL Arena &amp; Android APK</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer Disclaimer */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          Educational Simulation Notice: Fictional Bengaluru-inspired environment. Not a live
          operational tool.
        </span>
        <span>v1.1.0 · Deterministic Simulation &amp; Digital Twin</span>
      </footer>

      {/* Settings Modal */}
      {modal === 'SETTINGS' && (
        <ModalShell title="Simulation Settings" onClose={() => setModal(null)}>
          <div className="space-y-4 text-xs">
            <div>
              <label className="mb-1.5 block font-semibold text-slate-200">Graphics Quality</label>
              <div className="grid grid-cols-3 gap-2">
                {(['LOW', 'MEDIUM', 'HIGH'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => updateSettings({ graphicsQuality: q })}
                    className={`cursor-pointer rounded-lg border py-2 font-semibold ${
                      settings.graphicsQuality === q
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-slate-200">
                Experience Level (Progressive Disclosure)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['BEGINNER', 'STRATEGIC', 'EXPERT'] as ExperienceLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateSettings({ experienceLevel: lvl })}
                    className={`cursor-pointer rounded-lg border py-2 text-[11px] font-semibold ${
                      (settings.experienceLevel ?? 'BEGINNER') === lvl
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-slate-200">Target Frame Rate</label>
              <div className="grid grid-cols-2 gap-2">
                {([30, 60] as const).map((fpsTarget) => (
                  <button
                    key={fpsTarget}
                    type="button"
                    onClick={() => updateSettings({ targetFps: fpsTarget })}
                    className={`cursor-pointer rounded-lg border py-1.5 font-semibold ${
                      (settings.targetFps ?? 60) === fpsTarget
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {fpsTarget} FPS
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 flex items-center justify-between font-semibold text-slate-200">
                <span>Flood Intensity Multiplier</span>
                <span className="font-mono-telemetry text-cyan-300">
                  {settings.floodIntensity.toFixed(1)}x
                </span>
              </label>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.1}
                value={settings.floodIntensity}
                onChange={(e) => updateSettings({ floodIntensity: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="font-semibold text-slate-200">UI & Alert Audio</span>
              <button
                type="button"
                onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`cursor-pointer rounded-md px-3 py-1 font-semibold ${
                  settings.soundEnabled
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {settings.soundEnabled ? 'Enabled' : 'Muted'}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="font-semibold text-slate-200">Ambient Tactical Music</span>
              <button
                type="button"
                onClick={() => updateSettings({ musicEnabled: !settings.musicEnabled })}
                className={`cursor-pointer rounded-md px-3 py-1 font-semibold ${
                  settings.musicEnabled
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {settings.musicEnabled ? 'Playing' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3">
              <span className="font-semibold text-slate-200">Reduced Motion</span>
              <button
                type="button"
                onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
                className={`cursor-pointer rounded-md px-3 py-1 font-semibold ${
                  settings.reducedMotion
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {settings.reducedMotion ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-slate-200">
                Optimization Execution Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['AUTO', 'JAVA', 'LOCAL'] as OptimizationExecutionMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateSettings({ optimizationMode: mode })}
                    className={`cursor-pointer rounded-lg border py-1.5 font-semibold ${
                      (settings.optimizationMode ?? 'AUTO') === mode
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[10px] text-slate-400">
                AUTO prefers Java backend when signed in & online, falling back to local TypeScript.
              </p>
            </div>
            <InfrastructureStatusSection />
          </div>
        </ModalShell>
      )}

      {/* About Modal */}
      {modal === 'ABOUT' && (
        <ModalShell title="About CrisisVerse AI" onClose={() => setModal(null)}>
          <div className="space-y-3 text-xs leading-relaxed text-slate-300">
            <p>
              <strong>CrisisVerse AI</strong> is an educational 3D disaster response strategy game
              and digital twin prototype designed to teach emergency logistics, evacuation routing,
              and resource prioritization.
            </p>
            <p className="rounded-lg border border-amber-500/30 bg-amber-950/30 p-2.5 text-amber-200">
              <strong>Disclaimer:</strong> All city layouts, flood progression curves, and rescue
              outcomes are simplified fictional simulations for educational purposes and do not
              represent real-world emergency predictions.
            </p>
            <div>
              <div className="mb-1 font-semibold text-white">Controls</div>
              <ul className="list-inside list-disc space-y-1 text-slate-400">
                <li>Left-click: Select buildings, emergency vehicles, or SOS markers</li>
                <li>Right-drag / Left-drag: Orbit camera · Scroll: Zoom</li>
                <li>WASD / Arrow keys: Pan camera across the city grid</li>
              </ul>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
