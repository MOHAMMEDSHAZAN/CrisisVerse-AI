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
        skipAuth: true,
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
};
