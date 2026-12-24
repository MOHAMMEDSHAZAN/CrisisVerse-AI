import { AlertTriangle } from 'lucide-react';
import type { SaveConflictInfo } from '@/services/cloudSyncService';

interface SaveConflictDialogProps {
  conflict: SaveConflictInfo | null;
  onKeepBothAsNewSlot: () => void;
  onLoadServerVersion: () => void;
  onOverwriteServerVersion: () => void;
  onCancel: () => void;
}

export function SaveConflictDialog({
  conflict,
  onKeepBothAsNewSlot,
  onLoadServerVersion,
  onOverwriteServerVersion,
  onCancel,
}: SaveConflictDialogProps) {
  if (!conflict) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Save Synchronization Conflict"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-amber-500/50 bg-[#0b1220] p-6 text-slate-100 shadow-2xl">
        <div className="mb-3 flex items-center gap-2 text-amber-300">
          <AlertTriangle className="h-5 w-5" />
          <h3 className="text-base font-bold">Save Revision Conflict Detected</h3>
        </div>
        <p className="mb-4 text-xs text-slate-300">
          Another update modified this save slot on the local backend. Choose how to resolve without
          losing data:
        </p>

        <div className="mb-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-cyan-500/30 bg-slate-900/80 p-3">
            <div className="font-bold text-cyan-300">Local Unsaved State</div>
            <div className="mt-1 text-white">{conflict.localSaveName}</div>
            <div className="text-slate-400">Expected Rev: {conflict.localRevision}</div>
            <div className="text-slate-400">Tick: {conflict.localTick}</div>
            <div className="text-[10px] text-slate-500">
              {new Date(conflict.localUpdatedIso).toLocaleTimeString()}
            </div>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-slate-900/80 p-3">
            <div className="font-bold text-amber-300">Server Stored State</div>
            <div className="mt-1 text-white">{conflict.serverSaveName}</div>
            <div className="text-slate-400">Current Rev: {conflict.serverRevision}</div>
            <div className="text-slate-400">Mission: {conflict.missionTitle}</div>
            <div className="text-[10px] text-slate-500">
              {new Date(conflict.serverUpdatedIso).toLocaleTimeString()}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs font-semibold sm:grid-cols-2">
          <button
            type="button"
            onClick={onKeepBothAsNewSlot}
            className="cursor-pointer rounded-lg bg-cyan-500 px-3 py-2 text-slate-950 hover:bg-cyan-400"
          >
            Save Local as New Slot
          </button>
          <button
            type="button"
            onClick={onLoadServerVersion}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white hover:bg-slate-700"
          >
            Load Server Version
          </button>
          <button
            type="button"
            onClick={onOverwriteServerVersion}
            className="cursor-pointer rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-amber-200 hover:bg-amber-500/25"
          >
            Replace Server (Rev {conflict.serverRevision})
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-slate-400 hover:text-white"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
