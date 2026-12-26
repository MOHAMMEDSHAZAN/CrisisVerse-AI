import { useState } from 'react';
import { Award, Play, Plus, ShieldCheck, Trophy, Users, Wifi, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

type Tab = 'LOBBY' | 'MATCH' | 'LEADERBOARD' | 'TOURNAMENTS';

export function MultiplayerModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const [tab, setTab] = useState<Tab>('LOBBY');
  const [mode, setMode] = useState<'COOPERATIVE' | 'COMPETITIVE' | 'HUMAN_PLUS_AI'>('COOPERATIVE');
  const [role, setRole] = useState<'COMMANDER' | 'MEDICAL' | 'FIRE' | 'SAR'>('COMMANDER');
  const [ready, setReady] = useState(false);

  if (modal !== 'MULTIPLAYER') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-cyan-300">
              Real-Time Multiplayer Command Center (Phase 10A–10E)
            </h2>
            <p className="text-xs text-slate-400">
              Ticket-Authenticated WebSocket (`/ws/multiplayer`) · Authoritative Server Tick · Elo
              Rankings · Tournaments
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

        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              ['LOBBY', 'Rooms & Matchmaking', Users],
              ['MATCH', 'Authoritative Match HUD', Wifi],
              ['LEADERBOARD', 'Verified Leaderboard', Trophy],
              ['TOURNAMENTS', 'Tournaments', Award],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                tab === id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        {tab === 'LOBBY' && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs md:grid-cols-2">
            <div className="space-y-2">
              <div className="font-semibold text-cyan-300">Create / Join Room (2–4 Players)</div>
              <label className="block text-[11px] text-slate-400">Match Mode</label>
              <select
                value={mode}
                onChange={(e) =>
                  setMode(e.target.value as 'COOPERATIVE' | 'COMPETITIVE' | 'HUMAN_PLUS_AI')
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5"
              >
                <option value="COOPERATIVE">Cooperative Team (2–4 Players)</option>
                <option value="COMPETITIVE">Competitive Paired Simulation</option>
                <option value="HUMAN_PLUS_AI">Human + AI Teammates</option>
              </select>

              <label className="block text-[11px] text-slate-400">Assigned Role</label>
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as 'COMMANDER' | 'MEDICAL' | 'FIRE' | 'SAR')
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5"
              >
                <option value="COMMANDER">Emergency Commander</option>
                <option value="MEDICAL">Medical Coordinator</option>
                <option value="FIRE">Fire Response Coordinator</option>
                <option value="SAR">Rescue & Logistics Coordinator</option>
              </select>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReady((r) => !r)}
                  className={`flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 font-bold ${
                    ready ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> {ready ? 'Ready' : 'Mark Ready'}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('MATCH')}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-cyan-500 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Open Match HUD
                </button>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-900 p-3">
              <div className="font-semibold text-emerald-300">Protocol & Security Guarantees</div>
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                <li>Short-lived single-use connection tickets (no JWT in WebSocket URLs)</li>
                <li>Server-authoritative tick & SHA-256 state checksums</li>
                <li>Duplicate commandId & stale state version rejection (HTTP 409)</li>
                <li>Spectator read-only enforcement & role boundaries</li>
              </ul>
            </div>
          </div>
        )}

        {tab === 'MATCH' && (
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-cyan-300">
                Authoritative Match State · Mode: {mode} · Role: {role}
              </span>
              <span className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                <Play className="h-3 w-3" /> Server Tick Authoritative
              </span>
            </div>
            <p className="text-slate-400">
              Commands are sent via{' '}
              <code>POST /api/v1/multiplayer/rooms/{'{roomId}'}/commands</code> or WebSocket{' '}
              <code>/ws/multiplayer</code> with monotonic sequence numbers and idempotent command
              IDs.
            </p>
          </div>
        )}

        {tab === 'LEADERBOARD' && (
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="mb-2 font-semibold text-amber-300">
              Verified Elo Rankings (`GET /api/v1/multiplayer/leaderboards`)
            </div>
            <p className="text-slate-400">
              Only server-verified completed matches update <code>player_ratings</code> and{' '}
              <code>verified_match_results</code>; client-reported scores are rejected.
            </p>
          </div>
        )}

        {tab === 'TOURNAMENTS' && (
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="mb-2 font-semibold text-purple-300">
              Single-Elimination Tournaments (`POST /api/v1/multiplayer/tournaments`)
            </div>
            <p className="text-slate-400">
              Supports registration, seeded bracket ordering, and authoritative match result
              advancement.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
