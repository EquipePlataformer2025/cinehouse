import { create } from 'zustand';
import { adminService } from '@/services/adminService';
import type { PlatformSettings } from '@/types/auth';
import { DEFAULT_TRUSTED_EMBED_DOMAINS } from '@/config/constants';
import { envConfig } from '@/config/env';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'success' | 'error' | 'info';
}

interface UIState {
  settings: PlatformSettings;
  toasts: ToastItem[];
  trailerModal: { videoKey: string; title: string } | null;
  installModalOpen: boolean;
  loadSettings: () => Promise<void>;
  setSettings: (settings: PlatformSettings) => void;
  pushToast: (message: string, variant?: ToastItem['variant']) => void;
  removeToast: (id: string) => void;
  openTrailer: (videoKey: string, title: string) => void;
  closeTrailer: () => void;
  setInstallModalOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  settings: {
    platformName: envConfig.appName,
    logoUrl: null,
    trustedEmbedDomains: [...DEFAULT_TRUSTED_EMBED_DOMAINS],
    updatedAt: new Date().toISOString(),
  },
  toasts: [],
  trailerModal: null,
  installModalOpen: false,

  async loadSettings() {
    try {
      const settings = await adminService.getSettings();
      document.title = `${settings.platformName} — Filmes e Séries da Família`;
      set({ settings });
    } catch {
      // mantém padrão
    }
  },

  setSettings(settings) {
    document.title = `${settings.platformName} — Filmes e Séries da Família`;
    set({ settings });
  },

  pushToast(message, variant = 'info') {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, message, variant }] }));
    window.setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },

  removeToast(id) {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  openTrailer(videoKey, title) {
    set({ trailerModal: { videoKey, title } });
  },

  closeTrailer() {
    set({ trailerModal: null });
  },

  setInstallModalOpen(open) {
    set({ installModalOpen: open });
  },
}));
