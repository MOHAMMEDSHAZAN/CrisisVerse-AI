import { useState } from 'react';
import {
  DEFAULT_SANDBOX_CONFIG,
  type DisasterType,
  type SandboxConfig,
  validateSandboxConfig,
} from '@sim/index';
import { Download, Play, Upload, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useSimulationStore } from '@/store/useSimulationStore';

const DISASTER_OPTIONS: DisasterType[] = [
  'FLOOD',
  'EARTHQUAKE',
  'WILDFIRE',
  'POWER_OUTAGE',
  'MULTI_HAZARD',
];

export function SandboxModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const setScreen = useAppStore((s) => s.setScreen);
  const startSandboxMission = useSimulationStore((s) => s.startSandboxMission);

  const [config, setConfig] = useState<SandboxConfig>({ ...DEFAULT_SANDBOX_CONFIG });
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (modal !== 'SANDBOX') return null;

  const validation = validateSandboxConfig(config);

  const handleLaunch = () => {
    if (!validation.valid) {
      setFeedback(validation.errors.join(' '));
      return;
    }
    startSandboxMission(validation.sanitized);
    setModal(null);
    setScreen('GAME');
  };

  const handleExport = () => {
    setImportText(JSON.stringify(validation.sanitized, null, 2));
    setFeedback('Exported validated JSON configuration below.');
  };

  const handleImport = () => {
    try {
      const parsed = JSON.parse(importText) as Partial<SandboxConfig>;
      const res = validateSandboxConfig(parsed);
      setConfig(res.sanitized);
      setFeedback(
        res.valid
          ? 'Imported & validated JSON scenario.'
          : `Imported with clamped limits: ${res.errors.join(' ')}`,
      );
    } catch {
      setFeedback('Invalid JSON format. Import rejected.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Sandbox Scenario Editor</h2>
            <p className="text-xs text-slate-400">
              Configure reproducible seeds, disaster severity, and resource limits.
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

        <div className="grid grid-cols-2 gap-3 text-xs">
          <Field label="Scenario Title">
            <input
              type="text"
              value={config.title}
              onChange={(e) => setConfig({ ...config, title: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            />
          </Field>
          <Field label="Seed">
            <input
              type="number"
              value={config.seed}
              onChange={(e) => setConfig({ ...config, seed: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            />
          </Field>
          <Field label="Disaster Type">
            <select
              value={config.disasterType}
              onChange={(e) =>
                setConfig({ ...config, disasterType: e.target.value as DisasterType })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            >
              {DISASTER_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Severity (${config.severity.toFixed(1)}x)`}>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={config.severity}
              onChange={(e) => setConfig({ ...config, severity: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </Field>
          <Field label="Emergency Vehicles (2–8)">
            <input
              type="number"
              min={2}
              max={8}
              value={config.unitCount}
              onChange={(e) => setConfig({ ...config, unitCount: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            />
          </Field>
          <Field label="Civilian Population (10–120)">
            <input
              type="number"
              min={10}
              max={120}
              value={config.civilianCount}
              onChange={(e) => setConfig({ ...config, civilianCount: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            />
          </Field>
          <Field label="Hospital Capacity (60–400)">
            <input
              type="number"
              min={60}
              max={400}
              value={config.hospitalCapacity}
              onChange={(e) => setConfig({ ...config, hospitalCapacity: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            />
          </Field>
          <Field label="Duration Seconds (120–900)">
            <input
              type="number"
              min={120}
              max={900}
              value={config.durationSeconds}
              onChange={(e) => setConfig({ ...config, durationSeconds: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            />
          </Field>
        </div>

        {/* JSON Export/Import */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-300">JSON Configuration</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
              <button
                type="button"
                onClick={handleImport}
                className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" /> Import
              </button>
            </div>
          </div>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste exported JSON scenario config here..."
            className="font-mono-telemetry w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-[11px] text-slate-200"
          />
          {feedback && <div className="text-[11px] text-cyan-300">{feedback}</div>}
          {!validation.valid && (
            <div className="text-[11px] text-rose-400">{validation.errors.join(' ')}</div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={handleLaunch}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            <Play className="h-4 w-4 fill-current" />
            Launch Sandbox Scenario
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold text-slate-300">{label}</span>
      {children}
    </label>
  );
}
