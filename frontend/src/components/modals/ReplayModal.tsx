import { useEffect, useMemo, useState } from 'react';
import {
  type MissionRecording,
  exportRecordingJson,
  reconstructRecordingToTick,
  validateAndImportRecording,
} from '@sim/index';
import {
  Download,
  History,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteMissionRecording,
  listMissionRecordings,
  saveMissionRecording,
} from '@/services/temporalStorage';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function ReplayModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const screen = useAppStore((s) => s.screen);

  const lastRecording = useSimulationStore((s) => s.lastRecording);
  const checkpoints = useSimulationStore((s) => s.checkpoints);
  const competitiveMode = useSimulationStore((s) => s.competitiveMode);
  const restoreHistoricalCheckpoint = useSimulationStore((s) => s.restoreHistoricalCheckpoint);

  const [tab, setTab] = useState<'REPLAY' | 'CHECKPOINTS'>('REPLAY');
  const [recordings, setRecordings] = useState<MissionRecording[]>([]);
  const [selectedRecId, setSelectedRecId] = useState<string | null>(null);
  const [currentTick, setCurrentTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [eventFilter, setEventFilter] = useState<string>('ALL');
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (modal !== 'REPLAY') return;
    void listMissionRecordings().then((list) => {
      const merged =
        lastRecording && !list.some((r) => r.recordingId === lastRecording.recordingId)
          ? [lastRecording, ...list]
          : list;
      setRecordings(merged);
      if (merged.length > 0 && !selectedRecId) {
        setSelectedRecId(merged[0].recordingId);
      }
    });
  }, [modal, lastRecording, selectedRecId]);

  const activeRec = useMemo(
    () => recordings.find((r) => r.recordingId === selectedRecId) ?? recordings[0] ?? null,
    [recordings, selectedRecId],
  );

  const maxTick = useMemo(() => {
    if (!activeRec) return 0;
    const lastCp = activeRec.checkpoints[activeRec.checkpoints.length - 1]?.tick ?? 0;
    const lastCmd = activeRec.commands[activeRec.commands.length - 1]?.tick ?? 0;
    return Math.max(1, lastCp, lastCmd);
  }, [activeRec]);

  useEffect(() => {
    if (!playing || !activeRec) return;
    const timer = window.setInterval(() => {
      setCurrentTick((prev) => {
        if (prev >= maxTick) {
          setPlaying(false);
          return maxTick;
        }
        return Math.min(maxTick, prev + speed);
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [playing, activeRec, maxTick, speed]);

  const reconstructed = useMemo(() => {
    if (!activeRec) return null;
    return reconstructRecordingToTick(activeRec, currentTick);
  }, [activeRec, currentTick]);

  if (modal !== 'REPLAY') return null;

  const filteredEvents = (reconstructed?.state.causalEvents ?? []).filter(
    (ev) => eventFilter === 'ALL' || ev.origin === eventFilter,
  );

  const handleExport = () => {
    if (!activeRec) return;
    setImportText(exportRecordingJson(activeRec));
    setStatusMsg('Exported deterministic replay JSON below.');
  };

  const handleImport = async () => {
    const res = validateAndImportRecording(importText);
    if (!res.ok || !res.recording) {
      setStatusMsg(res.error ?? 'Import failed.');
      return;
    }
    await saveMissionRecording(res.recording);
    const list = await listMissionRecordings();
    setRecordings(list);
    setSelectedRecId(res.recording.recordingId);
    setCurrentTick(0);
    setStatusMsg('Imported & validated replay recording.');
  };

  const handleDelete = async (id: string) => {
    await deleteMissionRecording(id);
    const list = await listMissionRecordings();
    setRecordings(list);
    setSelectedRecId(list[0]?.recordingId ?? null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-white">Crisis Replay & Time Travel Engine</h2>
              <p className="text-xs text-slate-400">
                Deterministic simulation-state reconstruction from checkpoints & command logs.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setModal(null);
            }}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-2 border-b border-slate-800 pb-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('REPLAY')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold ${
              tab === 'REPLAY'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Mission Recordings ({recordings.length})
          </button>
          {screen === 'GAME' && (
            <button
              type="button"
              onClick={() => setTab('CHECKPOINTS')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold ${
                tab === 'CHECKPOINTS'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Time Travel Checkpoints ({checkpoints.length})
            </button>
          )}
        </div>

        {tab === 'CHECKPOINTS' ? (
          <div className="space-y-3 text-xs">
            {competitiveMode && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-2.5 text-rose-200">
                Time rewind is disabled during Human vs AI Championship matches.
              </div>
            )}
            <div className="grid max-h-72 gap-2 overflow-y-auto">
              {checkpoints.map((cp) => (
                <div
                  key={cp.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                >
                  <div>
                    <div className="font-semibold text-white">{cp.label}</div>
                    <div className="font-mono-telemetry text-[11px] text-slate-400">
                      Tick {cp.tick} · Evacuated: {cp.state.metrics.populationEvacuated} · Checksum:{' '}
                      {cp.checksum}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={competitiveMode}
                    onClick={() => {
                      if (restoreHistoricalCheckpoint(cp.id)) {
                        setModal(null);
                      }
                    }}
                    className="cursor-pointer rounded-lg bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Restore State
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {recordings.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-6 text-center text-slate-400">
                No mission recordings yet. Complete a mission or import a replay JSON below.
              </div>
            ) : (
              <>
                {/* Recording Selector */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeRec?.recordingId ?? ''}
                    onChange={(e) => {
                      setSelectedRecId(e.target.value);
                      setCurrentTick(0);
                      setPlaying(false);
                    }}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  >
                    {recordings.map((r) => (
                      <option key={r.recordingId} value={r.recordingId}>
                        {r.missionTitle} · Seed {r.seed} · {r.commands.length} cmds (
                        {r.finalScore?.totalScore ?? 0} pts)
                      </option>
                    ))}
                  </select>
                  {activeRec && (
                    <button
                      type="button"
                      onClick={() => handleDelete(activeRec.recordingId)}
                      title="Delete Recording"
                      className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 p-2 text-rose-400 hover:bg-slate-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Scrubber & Playback */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-telemetry text-cyan-300">
                      Tick {currentTick} / {maxTick} · T+
                      {reconstructed?.state.metrics.elapsedSeconds.toFixed(1)}s
                    </span>
                    <span className="font-mono-telemetry text-[11px] text-slate-400">
                      Checksum: {reconstructed?.checksum}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={maxTick}
                    value={currentTick}
                    onChange={(e) => {
                      setPlaying(false);
                      setCurrentTick(Number(e.target.value));
                    }}
                    className="w-full accent-cyan-400"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setCurrentTick(0);
                      }}
                      className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentTick((t) => Math.max(0, t - 5))}
                      className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200"
                    >
                      <SkipBack className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlaying(!playing)}
                      className="flex cursor-pointer items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1 font-bold text-slate-950"
                    >
                      {playing ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      {playing ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentTick((t) => Math.min(maxTick, t + 5))}
                      className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>

                    {[1, 2, 4].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSpeed(s)}
                        className={`cursor-pointer rounded px-2 py-1 font-semibold ${
                          speed === s
                            ? 'bg-cyan-500/25 text-cyan-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}

                    <select
                      value={eventFilter}
                      onChange={(e) => setEventFilter(e.target.value)}
                      className="ml-auto rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-200"
                    >
                      <option value="ALL">All Events</option>
                      <option value="PLAYER">Player Decisions</option>
                      <option value="SIMULATION">Simulation Rules</option>
                    </select>
                  </div>
                </div>

                {/* Reconstructed State Snapshot */}
                {reconstructed && (
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                      <div className="mb-2 font-bold text-emerald-300">Reconstructed Metrics</div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
                        <div>Phase: {reconstructed.state.phase}</div>
                        <div>Evacuated: {reconstructed.state.metrics.populationEvacuated}</div>
                        <div>At Risk: {reconstructed.state.metrics.populationAtRisk}</div>
                        <div>Casualties: {reconstructed.state.metrics.casualties}</div>
                        <div>Commands Applied: {reconstructed.appliedCommandsCount}</div>
                        <div>Score: {reconstructed.state.scoreBreakdown?.totalScore ?? 0}</div>
                      </div>
                    </div>

                    <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                      <div className="mb-1.5 font-bold text-cyan-300">
                        Replay Events ({filteredEvents.length})
                      </div>
                      {filteredEvents.slice(-8).map((ev) => (
                        <div key={ev.id} className="mb-1 text-[11px] text-slate-300">
                          <span className="font-mono-telemetry text-slate-500">
                            [{ev.timestampSec.toFixed(1)}s {ev.origin}]
                          </span>{' '}
                          {ev.description}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Export / Import */}
            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-300">Replay JSON Export / Import</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!activeRec}
                    onClick={handleExport}
                    className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" /> Export
                  </button>
                  <button
                    type="button"
                    onClick={handleImport}
                    className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200"
                  >
                    <Upload className="h-3.5 w-3.5" /> Import
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste versioned replay JSON here..."
                className="font-mono-telemetry w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-[10px] text-slate-200"
              />
              {statusMsg && <div className="text-[11px] text-cyan-300">{statusMsg}</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
