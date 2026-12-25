import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Laptop, LogOut, ShieldAlert, ShieldCheck, Trash2, X } from 'lucide-react';
import { ApiError } from '@/api/apiClient';
import { type AuthSessionView, type SecurityEventView, authService } from '@/auth/authService';
import { ApiErrorAlert, EmptyState, LoadingSpinner } from '@/components/common/StatusStates';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

export function SecuritySessionsModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);
  const logout = useAuthStore((s) => s.logout);

  const [sessions, setSessions] = useState<AuthSessionView[]>([]);
  const [events, setEvents] = useState<SecurityEventView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    null | { type: 'SINGLE'; id: string } | { type: 'OTHERS' } | { type: 'ALL' }
  >(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadData = useCallback(async () => {
    if (authMode !== 'AUTHENTICATED') return;
    setLoading(true);
    setError(null);
    try {
      const [sessPage, evPage] = await Promise.all([
        authService.listSessions(0, 20),
        authService.listSecurityEvents(0, 12),
      ]);
      setSessions(sessPage.content);
      setEvents(evPage.content);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.detail}${err.retryAfterSeconds ? ` (Retry in ${err.retryAfterSeconds}s)` : ''}`
          : 'Unable to load security sessions.',
      );
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    if (modal !== 'SECURITY_SESSIONS' || authMode !== 'AUTHENTICATED') return;
    let active = true;
    Promise.all([authService.listSessions(0, 20), authService.listSecurityEvents(0, 12)])
      .then(([sessPage, evPage]) => {
        if (!active) return;
        setSessions(sessPage.content);
        setEvents(evPage.content);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? `${err.detail}${err.retryAfterSeconds ? ` (Retry in ${err.retryAfterSeconds}s)` : ''}`
            : 'Unable to load security sessions.',
        );
      });
    return () => {
      active = false;
    };
  }, [modal, authMode]);

  if (modal !== 'SECURITY_SESSIONS') return null;

  const handleRevokeConfirmed = async () => {
    if (!confirmAction) return;
    setError(null);
    setNotice(null);
    try {
      if (confirmAction.type === 'SINGLE') {
        await authService.revokeSession(confirmAction.id);
        setNotice('Session revoked.');
      } else if (confirmAction.type === 'OTHERS') {
        const res = await authService.revokeOtherSessions();
        setNotice(res.message);
      } else {
        await authService.revokeAllSessions();
        await logout();
        setModal(null);
        return;
      }
      setConfirmAction(null);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to update session.');
      setConfirmAction(null);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      await logout();
      setModal(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Password change failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
            <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-cyan-200">
              Security &amp; Active Sessions
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close Security & Sessions"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {authMode !== 'AUTHENTICATED' ? (
            <EmptyState
              title="Guest Mode Active"
              description="Sign in to view active sessions, revoke devices, or inspect security activity."
            />
          ) : (
            <>
              {error && <ApiErrorAlert message={error} />}
              {notice && (
                <div className="rounded border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-emerald-200">
                  {notice}
                </div>
              )}

              {confirmAction && (
                <div className="flex items-center justify-between rounded-lg border border-amber-500/50 bg-amber-950/40 px-3 py-2.5">
                  <span className="text-amber-200">
                    {confirmAction.type === 'ALL'
                      ? 'Sign out of ALL sessions (including this browser)?'
                      : confirmAction.type === 'OTHERS'
                        ? 'Revoke all other active sessions?'
                        : 'Revoke this session immediately?'}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="cursor-pointer rounded border border-slate-600 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRevokeConfirmed()}
                      className="cursor-pointer rounded bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-500"
                    >
                      Confirm
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono text-xs font-semibold uppercase text-slate-300">
                  Sessions ({sessions.length})
                </h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ type: 'OTHERS' })}
                    className="cursor-pointer rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                  >
                    Sign Out Other Sessions
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ type: 'ALL' })}
                    className="flex cursor-pointer items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/20"
                  >
                    <LogOut className="h-3 w-3" />
                    Sign Out All
                  </button>
                </div>
              </div>

              {loading ? (
                <LoadingSpinner label="Loading sessions..." />
              ) : sessions.length === 0 ? (
                <EmptyState title="No Sessions Found" description="No session records available." />
              ) : (
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Laptop className="h-3.5 w-3.5 text-cyan-400" />
                          <span className="font-semibold text-slate-100">
                            {s.deviceLabel} · {s.browserInfo}
                          </span>
                          {s.current && (
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                              CURRENT
                            </span>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              s.status === 'ACTIVE'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Created: {new Date(s.createdAt).toLocaleString()} · Last active:{' '}
                          {new Date(s.lastActivityAt).toLocaleString()}
                        </div>
                      </div>
                      {s.status === 'ACTIVE' && !s.current && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'SINGLE', id: s.id })}
                          className="flex cursor-pointer items-center gap-1 rounded border border-red-500/30 px-2 py-1 text-[11px] text-red-300 hover:bg-red-950/60"
                        >
                          <Trash2 className="h-3 w-3" />
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => void handlePasswordChange(e)}
                className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/50 p-3"
              >
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-cyan-300">
                  <KeyRound className="h-3.5 w-3.5" />
                  Change Password (Revokes All Sessions)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (8-72 chars)"
                    className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  />
                  <button
                    type="submit"
                    className="cursor-pointer rounded bg-cyan-600 px-3 py-1.5 font-semibold text-white hover:bg-cyan-500"
                  >
                    Update Password
                  </button>
                </div>
              </form>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-slate-300">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                  Recent Security Activity
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto rounded border border-slate-800 bg-slate-950/50 p-2">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between border-b border-slate-800/60 py-1 text-[11px] last:border-none"
                    >
                      <span className="font-mono text-slate-200">
                        {ev.eventType}{' '}
                        <span className="text-slate-400">({ev.detail ?? ev.outcome})</span>
                      </span>
                      <span className="text-slate-500">
                        {new Date(ev.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
