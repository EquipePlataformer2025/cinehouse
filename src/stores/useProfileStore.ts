import { create } from 'zustand';
import { defaultPreferences, profileService } from '@/services/profileService';
import type { Profile, UserPreferences } from '@/types/auth';

const ACTIVE_PROFILE_KEY = 'cinehouse_active_profile_id';

interface ProfileState {
  profiles: Profile[];
  activeProfile: Profile | null;
  preferences: UserPreferences | null;
  loading: boolean;
  initialized: boolean;
  loadProfiles: (householdId: string) => Promise<Profile[]>;
  selectProfile: (profile: Profile) => Promise<void>;
  clearActiveProfile: () => void;
  resetProfiles: () => void;
  refreshActiveProfile: (householdId: string) => Promise<void>;
  updatePreferences: (prefs: UserPreferences) => Promise<void>;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  activeProfile: null,
  preferences: null,
  loading: false,
  initialized: false,

  async loadProfiles(householdId) {
    set({ loading: true });
    try {
      const profiles = await profileService.listProfiles(householdId);
      let active: Profile | null = get().activeProfile;

      if (active) {
        active = profiles.find((p) => p.id === active?.id) ?? null;
      } else {
        try {
          const savedId = window.sessionStorage.getItem(ACTIVE_PROFILE_KEY);
          if (savedId) {
            const candidate = profiles.find((p) => p.id === savedId);
            // Perfis protegidos por PIN não reabrem automaticamente após recarregar a sessão
            if (candidate && !candidate.hasPin) active = candidate;
          }
        } catch {
          // ignora
        }
      }

      const prefs = active ? await profileService.getPreferences(active.id) : null;
      set({ profiles, activeProfile: active, preferences: prefs, loading: false, initialized: true });
      return profiles;
    } catch {
      set({ loading: false, initialized: true });
      return [];
    }
  },

  async selectProfile(profile) {
    const prefs = await profileService.getPreferences(profile.id).catch(() => defaultPreferences(profile.id));
    try {
      if (!profile.hasPin) {
        window.sessionStorage.setItem(ACTIVE_PROFILE_KEY, profile.id);
      } else {
        window.sessionStorage.removeItem(ACTIVE_PROFILE_KEY);
      }
    } catch {
      // ignora
    }
    set({ activeProfile: profile, preferences: prefs, initialized: true });
  },

  clearActiveProfile() {
    try {
      window.sessionStorage.removeItem(ACTIVE_PROFILE_KEY);
    } catch {
      // ignora
    }
    set({ activeProfile: null, preferences: null });
  },

  resetProfiles() {
    try {
      window.sessionStorage.removeItem(ACTIVE_PROFILE_KEY);
    } catch {
      // ignora
    }
    set({ profiles: [], activeProfile: null, preferences: null, initialized: false });
  },

  async refreshActiveProfile(householdId) {
    await get().loadProfiles(householdId);
  },

  async updatePreferences(prefs) {
    const saved = await profileService.savePreferences(prefs);
    set({ preferences: saved });
  },
}));
