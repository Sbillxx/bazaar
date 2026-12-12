import { create } from 'zustand';

export interface User {
  id: string;
  username: string;
  email?: string | null;
  name: string;
  standName?: string | null;
  phone?: string | null;
  origin?: string | null;
  avatarUrl?: string | null;
  role: string;
  isTempPassword?: boolean;
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  updateProfile: (payload: {
    username?: string;
    name?: string;
    standName?: string;
    phone?: string;
    origin?: string;
    avatarUrl?: string | null;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<boolean>;
  logout: () => void;
  initialize: () => Promise<void>;
  clearError: () => void;
}

const API_URL = '/api';
export const TENANT_TOKEN_KEY = 'bazaar_tenant_token';
export const ADMIN_TOKEN_KEY = 'bazaar_admin_token';

/**
 * Store khusus untuk sesi Tenant (Halaman Utama /, /login, /dashboard).
 * Terisolasi dari sesi Admin agar login Admin tidak ikut tersinkron ke Portal Tenant.
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  login: async (username, password) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to login');
      }

      if (data.user?.role === 'ADMIN') {
        throw new Error('Akun Admin silakan masuk melalui halaman /admin/login');
      }

      localStorage.setItem(TENANT_TOKEN_KEY, data.token);
      set({ user: data.user, token: data.token, loading: false });
      return true;
    } catch (err: any) {
      set({ error: err.message || 'Login failed', loading: false });
      return false;
    }
  },

  updateProfile: async (payload) => {
    const token =
      get().token || (typeof window !== 'undefined' ? localStorage.getItem(TENANT_TOKEN_KEY) : null);
    if (!token) return false;

    set({ loading: true, error: null });
    try {
      const response = await fetch(`${API_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal memperbarui profil');
      }

      set({ user: data.user, loading: false });
      return true;
    } catch (err: any) {
      set({ error: err.message || 'Gagal memperbarui profil', loading: false });
      return false;
    }
  },

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TENANT_TOKEN_KEY);
    }
    set({ user: null, token: null, error: null });
  },

  initialize: async () => {
    if (typeof window === 'undefined') return;

    const token = localStorage.getItem(TENANT_TOKEN_KEY);
    if (!token) {
      set({ user: null, token: null, loading: false });
      return;
    }

    set({ loading: true, error: null });
    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const user = await response.json();
        if (user.role === 'ADMIN') {
          localStorage.removeItem(TENANT_TOKEN_KEY);
          set({ user: null, token: null, loading: false });
          return;
        }
        set({ user, token, loading: false });
      } else {
        localStorage.removeItem(TENANT_TOKEN_KEY);
        set({ user: null, token: null, loading: false });
      }
    } catch (err) {
      localStorage.removeItem(TENANT_TOKEN_KEY);
      set({ user: null, token: null, loading: false });
    }
  },
}));

/**
 * Store khusus untuk sesi Admin (/admin, /admin/login).
 * Menggunakan key localStorage terpisah (bazaar_admin_token).
 */
export const useAdminAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  login: async (username, password) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to login');
      }

      if (data.user?.role !== 'ADMIN') {
        throw new Error('Akses ditolak: Akun ini bukan akun Administrator');
      }

      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      set({ user: data.user, token: data.token, loading: false });
      return true;
    } catch (err: any) {
      set({ error: err.message || 'Login Admin gagal', loading: false });
      return false;
    }
  },

  updateProfile: async () => false,

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
    set({ user: null, token: null, error: null });
  },

  initialize: async () => {
    if (typeof window === 'undefined') return;

    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (!token) {
      set({ user: null, token: null, loading: false });
      return;
    }

    set({ loading: true, error: null });
    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const user = await response.json();
        if (user.role !== 'ADMIN') {
          localStorage.removeItem(ADMIN_TOKEN_KEY);
          set({ user: null, token: null, loading: false });
          return;
        }
        set({ user, token, loading: false });
      } else {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        set({ user: null, token: null, loading: false });
      }
    } catch (err) {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      set({ user: null, token: null, loading: false });
    }
  },
}));
