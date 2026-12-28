import { DEFAULT_TRUSTED_EMBED_DOMAINS } from '@/config/constants';
import { envConfig } from '@/config/env';
import { getSupabaseClient } from '@/lib/supabase';
import { createId, readDemoDb, writeDemoDb } from '@/services/storage/localDb';
import type { HouseholdMemberRecord, InvitationRecord, PlatformSettings } from '@/types/auth';
import type { FeaturedContentRecord } from '@/types/catalog';
import type { MediaType } from '@/types/database';
import type { PlaybackErrorRecord } from '@/types/player';
import { generateSecureToken, isValidEmail, safeExternalUrl, sanitizeText, sha256Hex } from '@/utils/security';

export interface AdminStats {
  totalMembers: number;
  totalProfiles: number;
  activeSources: number;
  inactiveSources: number;
  openErrors: number;
  featuredCount: number;
}

export const adminService = {
  async getSettings(): Promise<PlatformSettings> {
    if (envConfig.isDemoMode) {
      return { ...readDemoDb().settings };
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        platformName: envConfig.appName,
        logoUrl: null,
        trustedEmbedDomains: [...DEFAULT_TRUSTED_EMBED_DOMAINS],
        updatedAt: new Date().toISOString(),
      };
    }
    const { data } = await supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle();
    if (!data) {
      return {
        platformName: envConfig.appName,
        logoUrl: null,
        trustedEmbedDomains: [...DEFAULT_TRUSTED_EMBED_DOMAINS],
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      platformName: String(data.platform_name ?? 'CineHouse'),
      logoUrl: safeExternalUrl(data.logo_url as string | null),
      trustedEmbedDomains: Array.isArray(data.trusted_embed_domains)
        ? (data.trusted_embed_domains as string[])
        : [...DEFAULT_TRUSTED_EMBED_DOMAINS],
      updatedAt: String(data.updated_at),
    };
  },

  async updateSettings(patch: { platformName: string; logoUrl?: string | null; trustedEmbedDomains?: string[] }): Promise<PlatformSettings> {
    const cleanName = sanitizeText(patch.platformName, 40);
    if (cleanName.length < 2) throw new Error('Informe um nome com ao menos 2 caracteres.');
    const safeLogo = patch.logoUrl ? safeExternalUrl(patch.logoUrl) : null;

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      db.settings = {
        platformName: cleanName,
        logoUrl: safeLogo,
        trustedEmbedDomains: patch.trustedEmbedDomains?.length
          ? patch.trustedEmbedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean)
          : db.settings.trustedEmbedDomains,
        updatedAt: new Date().toISOString(),
      };
      writeDemoDb(db);
      return { ...db.settings };
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await supabase
      .from('platform_settings')
      .upsert({
        id: 1,
        platform_name: cleanName,
        logo_url: safeLogo,
        trusted_embed_domains: patch.trustedEmbedDomains ?? [...DEFAULT_TRUSTED_EMBED_DOMAINS],
      })
      .select()
      .single();
    if (error || !data) throw new Error('Não foi possível salvar as configurações.');
    return {
      platformName: String(data.platform_name),
      logoUrl: safeExternalUrl(data.logo_url as string | null),
      trustedEmbedDomains: Array.isArray(data.trusted_embed_domains)
        ? (data.trusted_embed_domains as string[])
        : [...DEFAULT_TRUSTED_EMBED_DOMAINS],
      updatedAt: String(data.updated_at),
    };
  },

  async getStats(): Promise<AdminStats> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      return {
        totalMembers: db.members.filter((m) => m.status === 'active').length,
        totalProfiles: db.profiles.length,
        activeSources: db.videoSources.filter((s) => s.status === 'active').length,
        inactiveSources: db.videoSources.filter((s) => s.status !== 'active').length,
        openErrors: db.playbackErrors.filter((e) => !e.resolved).length,
        featuredCount: db.featuredContent.filter((f) => f.active).length,
      };
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      return { totalMembers: 0, totalProfiles: 0, activeSources: 0, inactiveSources: 0, openErrors: 0, featuredCount: 0 };
    }

    const [members, profiles, sources, errors, featured] = await Promise.all([
      supabase.from('household_members').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('video_sources').select('status'),
      supabase.from('playback_errors').select('id', { count: 'exact', head: true }).eq('resolved', false),
      supabase.from('featured_content').select('id', { count: 'exact', head: true }).eq('active', true),
    ]);

    const srcList = sources.data ?? [];
    const activeSources = srcList.filter((s) => s.status === 'active').length;
    return {
      totalMembers: members.count ?? 0,
      totalProfiles: profiles.count ?? 0,
      activeSources,
      inactiveSources: srcList.length - activeSources,
      openErrors: errors.count ?? 0,
      featuredCount: featured.count ?? 0,
    };
  },

  async listMembers(): Promise<HouseholdMemberRecord[]> {
    if (envConfig.isDemoMode) {
      return [...readDemoDb().members];
    }
    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const [{ data: members }, { data: roles }] = await Promise.all([
      supabase.from('household_members').select('*').order('joined_at', { ascending: false }),
      supabase.from('user_roles').select('user_id, role'),
    ]);
    const roleMap = new Map<string, 'admin' | 'member'>(
      (roles ?? []).map((r) => [String(r.user_id), r.role === 'admin' ? 'admin' : 'member'])
    );
    return (members ?? []).map((m) => ({
      id: String(m.id),
      householdId: String(m.household_id),
      userId: String(m.user_id),
      email: String(m.email ?? ''),
      memberRole: (m.member_role as 'owner' | 'member') ?? 'member',
      platformRole: roleMap.get(String(m.user_id)) ?? 'member',
      status: (m.status as 'active' | 'revoked') ?? 'active',
      joinedAt: String(m.joined_at),
    }));
  },

  async toggleMemberAccess(memberId: string, status: 'active' | 'revoked'): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const target = db.members.find((m) => m.id === memberId);
      if (!target) throw new Error('Membro não encontrado.');
      if (target.platformRole === 'admin' && status === 'revoked') {
        throw new Error('Não é possível revogar o acesso do administrador principal.');
      }
      target.status = status;
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.from('household_members').update({ status }).eq('id', memberId);
    if (error) throw new Error('Não foi possível atualizar o acesso do membro.');
  },

  async listInvitations(): Promise<InvitationRecord[]> {
    if (envConfig.isDemoMode) {
      return [...readDemoDb().invitations].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data } = await supabase.from('invitations').select('*').order('created_at', { ascending: false });
    return (data ?? []).map((i) => ({
      id: String(i.id),
      householdId: String(i.household_id),
      email: String(i.email),
      status: i.status as InvitationRecord['status'],
      expiresAt: String(i.expires_at),
      createdAt: String(i.created_at),
    }));
  },

  async createInvitation(householdId: string, email: string, expiresInDays = 7): Promise<InvitationRecord> {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) throw new Error('Informe um e-mail válido.');

    const rawToken = generateSecureToken(24);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();
    const inviteUrl = `${window.location.origin}/convite?token=${encodeURIComponent(rawToken)}`;

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const record = {
        id: createId('inv'),
        householdId,
        email: cleanEmail,
        tokenHash,
        status: 'pending' as const,
        expiresAt,
        createdAt: new Date().toISOString(),
        inviteUrl,
      };
      db.invitations.unshift(record);
      writeDemoDb(db);
      return record;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const session = await supabase.auth.getSession();
    const accessToken = session.data.session?.access_token;

    // Prefere endpoint server-side com rate limiting
    const res = await fetch('/api/invitations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ householdId, email: cleanEmail, expiresInDays }),
    });

    if (res.ok) {
      const payload = (await res.json()) as { id: string; email: string; expiresAt: string; inviteUrl: string };
      return {
        id: payload.id,
        householdId,
        email: payload.email,
        status: 'pending',
        expiresAt: payload.expiresAt,
        createdAt: new Date().toISOString(),
        inviteUrl: payload.inviteUrl,
      };
    }

    // Fallback direto via RLS caso o deploy ainda não tenha service role na function
    const user = session.data.session?.user;
    if (!user) throw new Error('Sessão expirada.');
    const { data, error } = await supabase
      .from('invitations')
      .insert({
        household_id: householdId,
        email: cleanEmail,
        token_hash: tokenHash,
        invited_by: user.id,
        status: 'pending',
        expires_at: expiresAt,
      })
      .select()
      .single();
    if (error || !data) throw new Error('Não foi possível criar o convite.');

    return {
      id: String(data.id),
      householdId,
      email: cleanEmail,
      status: 'pending',
      expiresAt,
      createdAt: String(data.created_at),
      inviteUrl,
    };
  },

  async revokeInvitation(id: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const target = db.invitations.find((i) => i.id === id);
      if (target) target.status = 'revoked';
      writeDemoDb(db);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('invitations').update({ status: 'revoked' }).eq('id', id);
  },

  async listFeatured(): Promise<FeaturedContentRecord[]> {
    if (envConfig.isDemoMode) {
      return [...readDemoDb().featuredContent].sort((a, b) => a.sortOrder - b.sortOrder);
    }
    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data } = await supabase.from('featured_content').select('*').order('sort_order', { ascending: true });
    return (data ?? []).map((f) => ({
      id: String(f.id),
      tmdbId: Number(f.tmdb_id),
      mediaType: f.media_type as MediaType,
      title: String(f.title),
      overview: String(f.overview ?? ''),
      backdropPath: (f.backdrop_path as string | null) ?? null,
      posterPath: (f.poster_path as string | null) ?? null,
      releaseYear: String(f.release_year ?? ''),
      sortOrder: Number(f.sort_order ?? 1),
      active: Boolean(f.active),
    }));
  },

  async saveFeatured(input: Omit<FeaturedContentRecord, 'id'>): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const existing = db.featuredContent.find(
        (f) => f.tmdbId === input.tmdbId && f.mediaType === input.mediaType
      );
      if (existing) {
        Object.assign(existing, input);
      } else {
        db.featuredContent.push({ ...input, id: createId('feat') });
      }
      writeDemoDb(db);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('featured_content').upsert(
      {
        tmdb_id: input.tmdbId,
        media_type: input.mediaType,
        title: input.title,
        overview: input.overview,
        backdrop_path: input.backdropPath,
        poster_path: input.posterPath,
        release_year: input.releaseYear,
        sort_order: input.sortOrder,
        active: input.active,
      },
      { onConflict: 'tmdb_id,media_type' }
    );
  },

  async removeFeatured(id: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      db.featuredContent = db.featuredContent.filter((f) => f.id !== id);
      writeDemoDb(db);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('featured_content').delete().eq('id', id);
  },

  async listPlaybackErrors(): Promise<PlaybackErrorRecord[]> {
    if (envConfig.isDemoMode) {
      return [...readDemoDb().playbackErrors];
    }
    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from('playback_errors')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    return (data ?? []).map((e) => ({
      id: String(e.id),
      sourceId: (e.source_id as string | null) ?? null,
      profileId: (e.profile_id as string | null) ?? null,
      tmdbId: Number(e.tmdb_id),
      mediaType: e.media_type as MediaType,
      errorCode: String(e.error_code),
      errorMessage: String(e.error_message),
      resolved: Boolean(e.resolved),
      createdAt: String(e.created_at),
    }));
  },

  async resolvePlaybackError(id: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const target = db.playbackErrors.find((e) => e.id === id);
      if (target) target.resolved = true;
      writeDemoDb(db);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('playback_errors').update({ resolved: true }).eq('id', id);
  },
};
