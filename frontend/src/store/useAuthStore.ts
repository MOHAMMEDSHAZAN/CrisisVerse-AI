import { ApiError, registerTokenProvider, runSingleFlightRefresh } from '@/api/apiClient';
import {
  type LoginPayload,
  type RegisterPayload,
  type UserAccountView,
  authService,
} from '@/auth/authService';
import { create } from 'zustand';

export type AuthMode = 'GUEST' | 'AUTHENTICATED';

interface AuthState {
  mode: AuthMode;
  accessToken: string | null;
  expiresAtMs: number | null;
  account: UserAccountView | null;
  isRestoring: boolean;
  isSubmitting: boolean;
  sessionExpired: boolean;
  error: string | null;

  restoreSession: () => Promise<boolean>;
  login: (payload: LoginPayload) => Promise<boolean>;
  register: (payload: RegisterPayload) => Promise<boolean>;
  logout: () => Promise<void>;
  continueAsGuest: () => void;
  dismissSessionExpired: () => void;
  clearError: () => void;
}

const authChannel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('crisisverse_auth') : null;

let authEpoch = 0;

async function withCrossTabRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('crisisverse_refresh_lock', fn);
  }
  return fn();
}

export const useAuthStore = create<AuthState>((set, get) => {
  const applyAuthSuccess = (
    res: { accessToken: string; expiresInSec: number; user: UserAccountView },
    broadcast = true,
    expectedEpoch?: number,
  ) => {
    if (expectedEpoch !== undefined && expectedEpoch !== authEpoch) {
      return;
    }
    set({
      mode: 'AUTHENTICATED',
      accessToken: res.accessToken,
      expiresAtMs: Date.now() + res.expiresInSec * 1000,
      account: res.user,
      sessionExpired: false,
      error: null,
      isSubmitting: false,
      isRestoring: false,
    });
    if (broadcast && authChannel) {
      authChannel.postMessage({ type: 'AUTH_UPDATED', accountId: res.user.id });
    }
  };

  const clearPrivateState = (expired = false, broadcast = true) => {
    authEpoch += 1;
    set({
      mode: 'GUEST',
      accessToken: null,
      expiresAtMs: null,
      account: null,
      sessionExpired: expired,
      isSubmitting: false,
      isRestoring: false,
    });
    if (broadcast && authChannel) {
      authChannel.postMessage({ type: 'AUTH_LOGOUT' });
    }
  };

  registerTokenProvider({
    getAccessToken: () => get().accessToken,
    refreshAccessToken: async () => {
      return withCrossTabRefreshLock(async () => {
        try {
          const res = await authService.refresh();
          applyAuthSuccess(res, true);
          return res.accessToken;
        } catch {
          return null;
        }
      });
    },
    onSessionExpired: () => {
      if (get().mode === 'AUTHENTICATED') {
        clearPrivateState(true, true);
      }
    },
  });

  if (authChannel) {
    authChannel.onmessage = (ev) => {
      const msg = ev.data as { type?: string; accountId?: string };
      if (msg?.type === 'AUTH_LOGOUT') {
        clearPrivateState(false, false);
      } else if (msg?.type === 'AUTH_UPDATED') {
        const currentId = get().account?.id;
        if (get().mode !== 'AUTHENTICATED' || (msg.accountId && msg.accountId !== currentId)) {
          void get().restoreSession();
        }
      }
    };
  }

  return {
    mode: 'GUEST',
    accessToken: null,
    expiresAtMs: null,
    account: null,
    isRestoring: false,
    isSubmitting: false,
    sessionExpired: false,
    error: null,

    restoreSession: async () => {
      const startEpoch = authEpoch;
      set({ isRestoring: true });
      const token = await runSingleFlightRefresh(async () => {
        try {
          const res = await authService.refresh();
          applyAuthSuccess(res, false, startEpoch);
          return startEpoch === authEpoch ? res.accessToken : null;
        } catch {
          return null;
        }
      });
      if (!token) {
        set({ isRestoring: false });
        return false;
      }
      return true;
    },

    login: async (payload) => {
      set({ isSubmitting: true, error: null });
      try {
        const res = await authService.login(payload);
        applyAuthSuccess(res, true);
        return true;
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail : 'Unable to sign in.';
        set({ isSubmitting: false, error: msg });
        return false;
      }
    },

    register: async (payload) => {
      set({ isSubmitting: true, error: null });
      try {
        const res = await authService.register(payload);
        applyAuthSuccess(res, true);
        return true;
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail : 'Unable to register account.';
        set({ isSubmitting: false, error: msg });
        return false;
      }
    },

    logout: async () => {
      try {
        await authService.logout();
      } catch {
        // Always clear client memory state even if backend is unreachable
      }
      clearPrivateState(false, true);
    },

    continueAsGuest: () => {
      clearPrivateState(false, false);
    },

    dismissSessionExpired: () => set({ sessionExpired: false }),
    clearError: () => set({ error: null }),
  };
});
