import { apiRequest, clearCachedCsrfToken } from '@/api/apiClient';

export interface UserAccountView {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: 'PLAYER' | 'ADMIN';
  status: 'ACTIVE' | 'DISABLED';
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresInSec: number;
  user: UserAccountView;
}

export interface RegisterPayload {
  username: string;
  email: string;
  displayName: string;
  password: string;
}

export interface LoginPayload {
  usernameOrEmail: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface AuthSessionView {
  id: string;
  current: boolean;
  deviceLabel: string;
  browserInfo: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED' | 'COMPROMISED';
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  revokedAt?: string | null;
  revocationReason?: string | null;
}

export interface SecurityEventView {
  id: string;
  sessionId?: string | null;
  eventType: string;
  outcome: string;
  detail?: string | null;
  correlationId?: string | null;
  createdAt: string;
}

export interface RevokeSessionsResponse {
  revokedCount: number;
  message: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
}

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      includeCredentials: true,
      skipAuth: true,
      retryOnUnauthorized: false,
    });
    return res.data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      includeCredentials: true,
      skipAuth: true,
      retryOnUnauthorized: false,
    });
    return res.data;
  },

  async refresh(): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/refresh', {
      method: 'POST',
      includeCredentials: true,
      requiresCsrf: true,
      skipAuth: true,
      retryOnUnauthorized: false,
    });
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest<void>('/auth/logout', {
        method: 'POST',
        includeCredentials: true,
        requiresCsrf: true,
        skipAuth: false,
        retryOnUnauthorized: false,
      });
    } finally {
      clearCachedCsrfToken();
    }
  },

  async me(): Promise<UserAccountView> {
    const res = await apiRequest<UserAccountView>('/auth/me', {
      method: 'GET',
    });
    return res.data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await apiRequest<void>('/auth/change-password', {
      method: 'POST',
      body: payload,
      includeCredentials: true,
      retryOnUnauthorized: false,
    });
    clearCachedCsrfToken();
  },

  async listSessions(page = 0, size = 20): Promise<PageResponse<AuthSessionView>> {
    const res = await apiRequest<PageResponse<AuthSessionView>>(
      `/auth/sessions?page=${page}&size=${size}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async revokeSession(sessionId: string): Promise<void> {
    await apiRequest<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
  },

  async revokeOtherSessions(): Promise<RevokeSessionsResponse> {
    const res = await apiRequest<RevokeSessionsResponse>('/auth/sessions/revoke-others', {
      method: 'POST',
    });
    return res.data;
  },

  async revokeAllSessions(): Promise<RevokeSessionsResponse> {
    try {
      const res = await apiRequest<RevokeSessionsResponse>('/auth/sessions/revoke-all', {
        method: 'POST',
        includeCredentials: true,
      });
      return res.data;
    } finally {
      clearCachedCsrfToken();
    }
  },

  async listSecurityEvents(page = 0, size = 15): Promise<PageResponse<SecurityEventView>> {
    const res = await apiRequest<PageResponse<SecurityEventView>>(
      `/auth/security-events?page=${page}&size=${size}`,
      { method: 'GET' },
    );
    return res.data;
  },
};
