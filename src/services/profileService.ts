import { envConfig } from '@/config/env';
import { getSupabaseClient } from '@/lib/supabase';
import { createId, hashDemoSecret, readDemoDb, writeDemoDb } from '@/services/storage/localDb';
import type { Profile, UserPreferences } from '@/types/auth';
import type { MaturityRating } from '@/types/database';
import { isValidPin, sanitizeText } from '@/utils/security';

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    avatarId: String(row.avatar_id ?? 'cinema-red'),
    isKids: Boolean(row.is_kids),
    maturityLimit: (row.maturity_limit as MaturityRating) ?? '18',
    hasPin: Boolean(row.has_pin),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export const defaultPreferences = (profileId: string): UserPreferences => ({
  profileId,
  autoplayNextEpisode: true,
  preferredQuality: 'auto',
  audioLanguage: 'pt-BR',
  subtitleLanguage: 'pt-BR',
  subtitleSize: 'medium',
});

export const profileService = {
  async listProfiles(householdId: string): Promise<Profile[]> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      return db.profiles.filter((p) => p.householdId === householdId);
    }

    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: true });
    if (error) throw new Error('Não foi possível carregar os perfis.');
    return (data ?? []).map((r) => mapProfile(r as Record<string, unknown>));
  },

  async createProfile(input: {
    householdId: string;
    name: string;
    avatarId: string;
    isKids: boolean;
    maturityLimit: MaturityRating;
    pin?: string;
  }): Promise<Profile> {
    const cleanName = sanitizeText(input.name, 32);
    if (!cleanName) throw new Error('Informe um nome para o perfil.');
    if (input.pin && !isValidPin(input.pin)) {
      throw new Error('O PIN deve conter exatamente 4 dígitos.');
    }

    const limit: MaturityRating = input.isKids ? '10' : input.maturityLimit;

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      if (db.profiles.some((p) => p.householdId === input.householdId && p.name.toLowerCase() === cleanName.toLowerCase())) {
        throw new Error('Já existe um perfil com este nome.');
      }
      const now = new Date().toISOString();
      const profile: Profile = {
        id: createId('profile'),
        householdId: input.householdId,
        name: cleanName,
        avatarId: input.avatarId,
        isKids: input.isKids,
        maturityLimit: limit,
        hasPin: Boolean(input.pin),
        createdAt: now,
        updatedAt: now,
      };
      db.profiles.push(profile);
      db.preferences.push(defaultPreferences(profile.id));
      if (input.pin) {
        db.profilePins.push({
          profileId: profile.id,
          pinHash: await hashDemoSecret(input.pin),
          failedAttempts: 0,
          lockedUntil: null,
        });
      }
      writeDemoDb(db);
      return profile;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    if (!input.householdId) {
      throw new Error('Família não vinculada à sua conta. Recarregue a página e tente novamente.');
    }
    const { data, error } = await supabase
      .from('profiles')
      .insert({
        household_id: input.householdId,
        name: cleanName,
        avatar_id: input.avatarId,
        is_kids: input.isKids,
        maturity_limit: limit,
      })
      .select()
      .single();
    if (error || !data) {
      if (error?.code === '23505') {
        throw new Error('Já existe um perfil com este nome. Escolha outro nome.');
      }
      if (error?.code === '42501') {
        throw new Error('Sem permissão para criar perfil nesta conta. Faça login novamente.');
      }
      throw new Error(error?.message || 'Não foi possível criar o perfil.');
    }

    const created = mapProfile(data as Record<string, unknown>);
    if (input.pin) {
      await this.setPin(created.id, null, input.pin);
      created.hasPin = true;
    }
    return created;
  },

  async updateProfile(input: {
    profileId: string;
    name: string;
    avatarId: string;
    isKids: boolean;
    maturityLimit: MaturityRating;
  }): Promise<Profile> {
    const cleanName = sanitizeText(input.name, 32);
    if (!cleanName) throw new Error('Informe um nome válido.');
    const limit: MaturityRating = input.isKids ? '10' : input.maturityLimit;

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const profile = db.profiles.find((p) => p.id === input.profileId);
      if (!profile) throw new Error('Perfil não encontrado.');
      profile.name = cleanName;
      profile.avatarId = input.avatarId;
      profile.isKids = input.isKids;
      profile.maturityLimit = limit;
      profile.updatedAt = new Date().toISOString();
      writeDemoDb(db);
      return { ...profile };
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await supabase
      .from('profiles')
      .update({
        name: cleanName,
        avatar_id: input.avatarId,
        is_kids: input.isKids,
        maturity_limit: limit,
      })
      .eq('id', input.profileId)
      .select()
      .single();
    if (error || !data) {
      if (error?.code === '23505') {
        throw new Error('Já existe outro perfil com este nome.');
      }
      throw new Error(error?.message || 'Não foi possível atualizar o perfil.');
    }
    return mapProfile(data as Record<string, unknown>);
  },

  async deleteProfile(profileId: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      if (db.profiles.length <= 1) {
        throw new Error('Mantenha pelo menos um perfil ativo.');
      }
      db.profiles = db.profiles.filter((p) => p.id !== profileId);
      db.profilePins = db.profilePins.filter((p) => p.profileId !== profileId);
      db.favorites = db.favorites.filter((f) => f.profileId !== profileId);
      db.watchProgress = db.watchProgress.filter((w) => w.profileId !== profileId);
      db.watchHistory = db.watchHistory.filter((w) => w.profileId !== profileId);
      db.searchHistory = db.searchHistory.filter((s) => s.profileId !== profileId);
      db.preferences = db.preferences.filter((p) => p.profileId !== profileId);
      db.ratings = db.ratings.filter((r) => r.profileId !== profileId);
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.from('profiles').delete().eq('id', profileId);
    if (error) throw new Error('Não foi possível excluir o perfil.');
  },

  async setPin(profileId: string, currentPin: string | null, newPin: string): Promise<void> {
    if (newPin && !isValidPin(newPin)) {
      throw new Error('O PIN deve conter exatamente 4 dígitos numéricos.');
    }

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const profile = db.profiles.find((p) => p.id === profileId);
      if (!profile) throw new Error('Perfil não encontrado.');
      const existing = db.profilePins.find((p) => p.profileId === profileId);
      if (existing) {
        const currentHash = await hashDemoSecret(currentPin ?? '');
        if (currentHash !== existing.pinHash) {
          throw new Error('PIN atual incorreto.');
        }
      }
      if (!newPin) {
        db.profilePins = db.profilePins.filter((p) => p.profileId !== profileId);
        profile.hasPin = false;
      } else {
        const pinHash = await hashDemoSecret(newPin);
        if (existing) {
          existing.pinHash = pinHash;
          existing.failedAttempts = 0;
          existing.lockedUntil = null;
        } else {
          db.profilePins.push({
            profileId,
            pinHash,
            failedAttempts: 0,
            lockedUntil: null,
          });
        }
        profile.hasPin = true;
      }
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.rpc('set_profile_pin', {
      p_profile_id: profileId,
      p_current_pin: currentPin,
      p_new_pin: newPin,
    });
    if (error) throw new Error(error.message || 'Não foi possível atualizar o PIN.');
  },

  async verifyPin(profileId: string, pin: string): Promise<{ valid: boolean; error?: string; remainingAttempts?: number }> {
    if (!isValidPin(pin)) {
      return { valid: false, error: 'Informe um PIN com 4 dígitos.' };
    }

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const record = db.profilePins.find((p) => p.profileId === profileId);
      if (!record) return { valid: true, remainingAttempts: 5 };

      if (record.lockedUntil && new Date(record.lockedUntil).getTime() > Date.now()) {
        return { valid: false, error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' };
      }

      const providedHash = await hashDemoSecret(pin);
      if (providedHash === record.pinHash) {
        record.failedAttempts = 0;
        record.lockedUntil = null;
        writeDemoDb(db);
        return { valid: true, remainingAttempts: 5 };
      }

      record.failedAttempts += 1;
      if (record.failedAttempts >= 5) {
        record.failedAttempts = 0;
        record.lockedUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString();
        writeDemoDb(db);
        return { valid: false, remainingAttempts: 0, error: 'PIN incorreto. Perfil bloqueado por 5 minutos.' };
      }
      writeDemoDb(db);
      const remaining = 5 - record.failedAttempts;
      return {
        valid: false,
        remainingAttempts: remaining,
        error: `PIN incorreto. Restam ${remaining} tentativa(s).`,
      };
    }

    const supabase = getSupabaseClient();
    if (!supabase) return { valid: false, error: 'Servidor indisponível.' };

    // Validação exclusivamente server-side via RPC SECURITY DEFINER
    const { data, error } = await supabase.rpc('verify_profile_pin', {
      p_profile_id: profileId,
      p_pin: pin,
    });
    if (error || !data) {
      return { valid: false, error: 'Erro ao validar o PIN no servidor.' };
    }
    return {
      valid: Boolean(data.valid),
      error: data.error,
      remainingAttempts: data.remaining_attempts,
    };
  },

  async getPreferences(profileId: string): Promise<UserPreferences> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      return db.preferences.find((p) => p.profileId === profileId) ?? defaultPreferences(profileId);
    }

    const supabase = getSupabaseClient();
    if (!supabase) return defaultPreferences(profileId);
    const { data } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('profile_id', profileId)
      .maybeSingle();

    if (!data) return defaultPreferences(profileId);
    return {
      profileId,
      autoplayNextEpisode: Boolean(data.autoplay_next_episode),
      preferredQuality: (data.preferred_quality as UserPreferences['preferredQuality']) ?? 'auto',
      audioLanguage: String(data.audio_language ?? 'pt-BR'),
      subtitleLanguage: String(data.subtitle_language ?? 'pt-BR'),
      subtitleSize: (data.subtitle_size as UserPreferences['subtitleSize']) ?? 'medium',
    };
  },

  async savePreferences(prefs: UserPreferences): Promise<UserPreferences> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const idx = db.preferences.findIndex((p) => p.profileId === prefs.profileId);
      if (idx >= 0) db.preferences[idx] = { ...prefs };
      else db.preferences.push({ ...prefs });
      writeDemoDb(db);
      return prefs;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.from('user_preferences').upsert({
      profile_id: prefs.profileId,
      autoplay_next_episode: prefs.autoplayNextEpisode,
      preferred_quality: prefs.preferredQuality,
      audio_language: prefs.audioLanguage,
      subtitle_language: prefs.subtitleLanguage,
      subtitle_size: prefs.subtitleSize,
    });
    if (error) throw new Error('Não foi possível salvar suas preferências.');
    return prefs;
  },
};
