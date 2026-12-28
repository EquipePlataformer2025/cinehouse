import { create } from 'zustand';
import { authService } from '@/services/authService';
import type { AuthUser } from '@/types/auth';

interface AuthState {
  user: AuthUser | null;
  initialized: boolean;
  loading: boolean;
  initialize: () => Promise<void>;
  login: (email: string, password: string, rememberMe: boolean) => Promise<AuthUser>;
  register: (
    email: string,
    password: string,
    householdName?: string
  ) => Promise<{ user: AuthUser | null; needsEmailConfirmation: boolean }>;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  initialized: false,
  loading: false,

  async initialize() {
    set({ loading: true });
    try {
      const user = await authService.getCurrentSession();
      set({ user, initialized: true, loading: false });
    } catch {
      set({ user: null, initialized: true, loading: false });
    }
  },

  async login(email, password, rememberMe) {
    set({ loading: true });
    try {
      const user = await authService.login(email, password, rememberMe);
      set({ user, initialized: true, loading: false });
      return user;
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },

  async register(email, password, householdName) {
    set({ loading: true });
    try {
      const result = await authService.register(email, password, householdName);
      if (result.user) {
        set({ user: result.user, initialized: true, loading: false });
      } else {
        set({ loading: false });
      }
      return result;
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },

  setUser(user) {
    set({ user, initialized: true });
  },

  async logout() {
    await authService.logout();
    set({ user: null });
  },
}));
