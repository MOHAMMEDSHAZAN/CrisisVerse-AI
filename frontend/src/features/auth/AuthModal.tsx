import { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

interface AuthModalProps {
  open: boolean;
  initialTab?: 'LOGIN' | 'REGISTER';
  onClose: () => void;
}

function passwordStrength(pw: string): { label: string; color: string; score: number } {
  let score = 0;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: 'Weak (min 10 chars recommended)', color: 'bg-rose-500', score };
  if (score <= 2) return { label: 'Moderate', color: 'bg-amber-500', score };
  return { label: 'Strong', color: 'bg-emerald-500', score };
}

export function AuthModal({ open, initialTab = 'LOGIN', onClose }: AuthModalProps) {
  const [tab, setTab] = useState<'LOGIN' | 'REGISTER'>(initialTab);
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localValidation, setLocalValidation] = useState<string | null>(null);

  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const continueAsGuest = useAuthStore((s) => s.continueAsGuest);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const serverError = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  if (!open) return null;

  const strength = passwordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalValidation(null);
    clearError();

    if (tab === 'LOGIN') {
      if (!identifier.trim() || !password) {
        setLocalValidation('Enter your username or email and password.');
        return;
      }
      const ok = await login({ usernameOrEmail: identifier.trim(), password });
      if (ok) onClose();
      return;
    }

    if (username.trim().length < 3) {
      setLocalValidation('Username must be at least 3 characters.');
      return;
    }
    if (!email.includes('@')) {
      setLocalValidation('Enter a valid email address.');
      return;
    }
    if (displayName.trim().length < 2) {
      setLocalValidation('Display name must be at least 2 characters.');
      return;
    }
    if (password.length < 10) {
      setLocalValidation('Password must be at least 10 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalValidation('Passwords do not match.');
      return;
    }

    const ok = await register({
      username: username.trim(),
      email: email.trim(),
      displayName: displayName.trim(),
      password,
    });
    if (ok) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CrisisVerse Account Authentication"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-cyan-500/30 bg-[#0b1220] p-6 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold tracking-wide text-white">
              CRISISVERSE COMMAND ACCESS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('LOGIN');
              setLocalValidation(null);
              clearError();
            }}
            className={`cursor-pointer rounded-md py-1.5 ${
              tab === 'LOGIN' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('REGISTER');
              setLocalValidation(null);
              clearError();
            }}
            className={`cursor-pointer rounded-md py-1.5 ${
              tab === 'REGISTER'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {(localValidation || serverError) && (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
          >
            {localValidation ?? serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {tab === 'LOGIN' ? (
            <div>
              <label htmlFor="auth-identifier" className="mb-1 block text-slate-300">
                Username or Email
              </label>
              <input
                id="auth-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                placeholder="commander_01"
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="auth-username" className="mb-1 block text-slate-300">
                    Username
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                    placeholder="commander_01"
                  />
                </div>
                <div>
                  <label htmlFor="auth-display" className="mb-1 block text-slate-300">
                    Display Name
                  </label>
                  <input
                    id="auth-display"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                    placeholder="Commander Aria"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="auth-email" className="mb-1 block text-slate-300">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                  placeholder="aria@crisisverse.local"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-slate-300">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={tab === 'LOGIN' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 pr-9 text-white focus:border-cyan-400 focus:outline-none"
                placeholder="••••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2 cursor-pointer text-slate-400 hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {tab === 'REGISTER' && password.length > 0 && (
              <div className="mt-1.5">
                <div className="h-1 w-full overflow-hidden rounded bg-slate-800">
                  <div
                    className={`h-full transition-all ${strength.color}`}
                    style={{ width: `${Math.min(100, strength.score * 25)}%` }}
                  />
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">{strength.label}</p>
              </div>
            )}
          </div>

          {tab === 'REGISTER' && (
            <div>
              <label htmlFor="auth-confirm" className="mb-1 block text-slate-300">
                Confirm Password
              </label>
              <input
                id="auth-confirm"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                placeholder="••••••••••"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
          >
            {tab === 'LOGIN' ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
            <span>
              {isSubmitting ? 'Authenticating...' : tab === 'LOGIN' ? 'Sign In' : 'Create Account'}
            </span>
          </button>
        </form>

        <div className="mt-4 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => {
              continueAsGuest();
              onClose();
            }}
            className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900/70 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
          >
            Continue in Local Guest Mode
          </button>
        </div>
      </div>
    </div>
  );
}
