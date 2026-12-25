import { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, KeyRound, Shield, Trophy, User, X } from 'lucide-react';
import { ApiError } from '@/api/apiClient';
import {
  APPROVED_AVATARS,
  type AchievementStatusView,
  type MissionSessionView,
  type PlayerProfileView,
  type PlayerStatisticsView,
  playerApi,
} from '@/api/playerApi';
import { authService } from '@/auth/authService';
import { ApiErrorAlert, EmptyState, LoadingSpinner } from '@/components/common/StatusStates';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSimulationStore } from '@/store/useSimulationStore';

export function PlayerDashboardModal() {
  const modal = useAppStore((s) => s.modal);
  const setModal = useAppStore((s) => s.setModal);
  const authMode = useAuthStore((s) => s.mode);
  const localProgression = useSimulationStore((s) => s.progression);

  const [profile, setProfile] = useState<PlayerProfileView | null>(null);
  const [stats, setStats] = useState<PlayerStatisticsView | null>(null);
  const [achievements, setAchievements] = useState<AchievementStatusView[]>([]);
  const [history, setHistory] = useState<MissionSessionView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [difficulty, setDifficulty] =
    useState<PlayerProfileView['preferredDifficulty']>('INTERMEDIATE');
  const [avatarId, setAvatarId] = useState('avatar-responder');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadAll = useCallback(async () => {
    if (authMode !== 'AUTHENTICATED') return;
    setLoading(true);
    setError(null);
    try {
      const [p, s, a, h] = await Promise.all([
        playerApi.getMyProfile(),
        playerApi.getMyStatistics(),
        playerApi.getMyAchievements(),
        playerApi.getMyMissionHistory(0, 8),
      ]);
      setProfile(p);
      setStats(s);
      setAchievements(a);
      setHistory(h.content);
      setDisplayName(p.displayName);
      setDifficulty(p.preferredDifficulty);
      setAvatarId(p.avatarId);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to load player dashboard.');
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    if (modal === 'PROFILE' && authMode === 'AUTHENTICATED') {
      void Promise.resolve().then(() => loadAll());
    }
  }, [modal, authMode, loadAll]);

  if (modal !== 'PROFILE') return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setError(null);
    try {
      const updated = await playerApi.updateMyProfile({
        displayName: displayName.trim(),
        preferredDifficulty: difficulty,
        avatarId,
      });
      setProfile(updated);
      setStatusMsg('Profile updated and persisted on backend.');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to update profile.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setError(null);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated. Other refresh sessions have been revoked.');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Password change failed.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player Command Dashboard"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#0b1220] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">PLAYER COMMAND DASHBOARD</h2>
          </div>
          <div className="flex items-center gap-2">
            {authMode === 'AUTHENTICATED' && (
              <button
                type="button"
                onClick={() => setModal('SECURITY_SESSIONS')}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Shield className="h-3.5 w-3.5 text-cyan-400" />
                Sessions &amp; Security
              </button>
            )}
            <button
              type="button"
              onClick={() => setModal(null)}
              aria-label="Close player dashboard"
              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          {authMode !== 'AUTHENTICATED' ? (
            <EmptyState
              title="Local Guest Mode Active"
              description={`Local XP: ${localProgression.xp} | Local Level: ${localProgression.level} | Local Missions Completed: ${localProgression.stats.missionsCompleted}. Sign in to access server-backed profile, achievements, and mission history.`}
            />
          ) : loading ? (
            <LoadingSpinner label="Loading server-backed player profile..." />
          ) : (
            <>
              {error && <ApiErrorAlert message={error} onRetry={() => void loadAll()} />}
              {statusMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {profile && stats && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                    <div className="text-[11px] font-semibold uppercase text-cyan-400">
                      Server-Verified Progression
                    </div>
                    <div className="mt-2 text-2xl font-bold text-white">
                      Level {stats.playerLevel}
                    </div>
                    <div className="text-slate-300">Verified XP: {stats.experiencePoints}</div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Verified Completions: {stats.verifiedCompletions} | Best Verified Score:{' '}
                      {stats.bestVerifiedScore}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                    <div className="text-[11px] font-semibold uppercase text-amber-400">
                      Client-Reported Activity (Unverified)
                    </div>
                    <div className="mt-2 text-2xl font-bold text-white">
                      {stats.totalAttempts} Attempts
                    </div>
                    <div className="text-slate-300">
                      Unverified Completions: {stats.unverifiedCompletions} | Reported Rescued:{' '}
                      {stats.reportedCiviliansRescued}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Best Reported Score: {stats.bestReportedScore}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                    <div className="text-[11px] font-semibold uppercase text-emerald-400">
                      Local Browser Progression
                    </div>
                    <div className="mt-2 text-2xl font-bold text-white">
                      Local Lv {localProgression.level}
                    </div>
                    <div className="text-slate-300">Local XP: {localProgression.xp}</div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      Local Missions: {localProgression.stats.missionsCompleted} · Avg Score:{' '}
                      {Math.round(localProgression.stats.avgScore)}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <form
                  onSubmit={handleSaveProfile}
                  className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4"
                >
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Shield className="h-4 w-4 text-cyan-400" />
                    <span>Edit Command Profile</span>
                  </div>
                  <div>
                    <label htmlFor="profile-display-name" className="mb-1 block text-slate-400">
                      Display Name
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="profile-diff" className="mb-1 block text-slate-400">
                        Preferred Difficulty
                      </label>
                      <select
                        id="profile-diff"
                        value={difficulty}
                        onChange={(e) =>
                          setDifficulty(e.target.value as PlayerProfileView['preferredDifficulty'])
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white"
                      >
                        <option value="BEGINNER">BEGINNER</option>
                        <option value="INTERMEDIATE">INTERMEDIATE</option>
                        <option value="ADVANCED">ADVANCED</option>
                        <option value="EXPERT">EXPERT</option>
                        <option value="ADAPTIVE">ADAPTIVE</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="profile-avatar" className="mb-1 block text-slate-400">
                        Avatar
                      </label>
                      <select
                        id="profile-avatar"
                        value={avatarId}
                        onChange={(e) => setAvatarId(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white"
                      >
                        {APPROVED_AVATARS.map((av) => (
                          <option key={av.id} value={av.id}>
                            {av.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="cursor-pointer rounded-lg bg-cyan-500 px-4 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    Save Profile
                  </button>
                </form>

                <form
                  onSubmit={handlePasswordChange}
                  className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4"
                >
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <KeyRound className="h-4 w-4 text-amber-400" />
                    <span>Change Account Password</span>
                  </div>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 10 chars)"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                  />
                  <button
                    type="submit"
                    className="cursor-pointer rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/20"
                  >
                    Update Password
                  </button>
                </form>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-2 font-semibold text-white">
                  <Trophy className="h-4 w-4 text-amber-400" />
                  <span>
                    Server-Verified Achievements ({achievements.filter((a) => a.unlocked).length}/
                    {achievements.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
                  {achievements.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-lg border p-2.5 ${
                        a.unlocked
                          ? 'border-emerald-500/40 bg-emerald-950/30'
                          : 'border-slate-800 bg-slate-900/40 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold text-white">
                        <span>{a.title}</span>
                        <Award className="h-3.5 w-3.5 text-amber-400" />
                      </div>
                      <p className="mt-1 text-[10px] text-slate-400">{a.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 font-semibold text-white">Server Mission Session History</div>
                {history.length === 0 ? (
                  <EmptyState
                    title="No Server Mission Sessions Yet"
                    description="Start a mission from the Campaign menu while signed in to record server-backed sessions."
                  />
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-900 text-slate-400">
                        <tr>
                          <th className="px-3 py-2">Mission</th>
                          <th className="px-3 py-2">Seed</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Verification</th>
                          <th className="px-3 py-2">Reported Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {history.map((h) => (
                          <tr key={h.id}>
                            <td className="px-3 py-2 font-semibold text-white">{h.missionId}</td>
                            <td className="px-3 py-2 font-mono text-cyan-300">{h.seed}</td>
                            <td className="px-3 py-2">{h.status}</td>
                            <td className="px-3 py-2">
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                                {h.verificationStatus}
                              </span>
                            </td>
                            <td className="px-3 py-2">{h.reportedScore ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
