import { envConfig } from '@/config/env';
import { getSupabaseClient } from '@/lib/supabase';
import { createId, readDemoDb, writeDemoDb } from '@/services/storage/localDb';
import type { MediaType, PlaybackType, SourceStatus } from '@/types/database';
import type { PlaybackErrorRecord, SourceImportPreviewRow, SubtitleTrack, VideoSourceRecord } from '@/types/player';
import { redactSensitiveText, sanitizeText, validateSourceUrl } from '@/utils/security';

function mapSourceRow(row: Record<string, unknown>): VideoSourceRecord {
  return {
    id: String(row.id),
    tmdbId: Number(row.tmdb_id),
    mediaType: (row.media_type as MediaType) ?? 'movie',
    seasonNumber: row.season_number === null || row.season_number === undefined ? null : Number(row.season_number),
    episodeNumber: row.episode_number === null || row.episode_number === undefined ? null : Number(row.episode_number),
    title: (row.title as string | null) ?? null,
    url: String(row.url),
    playbackType: (row.playback_type as PlaybackType) ?? 'mp4',
    language: String(row.language ?? 'pt-BR'),
    quality: String(row.quality ?? '1080p'),
    serverName: String(row.server_name ?? 'Servidor Principal'),
    subtitles: Array.isArray(row.subtitles) ? (row.subtitles as SubtitleTrack[]) : [],
    status: (row.status as SourceStatus) ?? 'active',
    priority: Number(row.priority ?? 1),
    licenseNote: (row.license_note as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export interface VideoSourceInput {
  tmdbId: number;
  mediaType: MediaType;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
  title?: string | null;
  url: string;
  playbackType: PlaybackType;
  language: string;
  quality: string;
  serverName: string;
  subtitles?: SubtitleTrack[];
  status?: SourceStatus;
  priority?: number;
  licenseNote?: string | null;
}

const VALID_TYPES = new Set<PlaybackType>(['mp4', 'hls', 'embed', 'external', 'personal']);
const VALID_STATUS = new Set<SourceStatus>(['active', 'inactive', 'error']);

export function parseImportSources(
  rawText: string,
  format: 'csv' | 'json',
  extraTrustedDomains: string[] = []
): SourceImportPreviewRow[] {
  const preview: SourceImportPreviewRow[] = [];

  if (format === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return [{ rowNumber: 1, valid: false, errors: ['JSON inválido. Verifique a sintaxe.'] }];
    }
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    rows.forEach((item, idx) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      preview.push(validateRawImportRow(idx + 1, obj, extraTrustedDomains));
    });
    return preview;
  }

  // Parser CSV com suporte a aspas simples/duplas
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return [{ rowNumber: 1, valid: false, errors: ['O CSV deve conter cabeçalho e ao menos uma linha.'] }];
  }

  const splitCsv = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitCsv(lines[0]).map((h) => h.trim().toLowerCase());
  lines.slice(1).forEach((line, idx) => {
    const cols = splitCsv(line);
    const obj: Record<string, unknown> = {};
    headers.forEach((header, hIdx) => {
      obj[header] = cols[hIdx] ?? '';
    });
    preview.push(validateRawImportRow(idx + 2, obj, extraTrustedDomains));
  });

  return preview;
}

function validateRawImportRow(
  rowNumber: number,
  obj: Record<string, unknown>,
  extraTrustedDomains: string[]
): SourceImportPreviewRow {
  const errors: string[] = [];
  const tmdbId = Number(obj.tmdb_id ?? obj.tmdbId);
  const mediaType = String(obj.media_type ?? obj.mediaType ?? 'movie').toLowerCase() as MediaType;
  const playbackType = String(obj.playback_type ?? obj.playbackType ?? 'mp4').toLowerCase() as PlaybackType;
  const rawUrl = String(obj.url ?? '').trim();
  const statusRaw = String(obj.status ?? 'active').toLowerCase() as SourceStatus;
  const priority = Number(obj.priority ?? 1);
  const seasonVal = obj.season_number ?? obj.seasonNumber;
  const episodeVal = obj.episode_number ?? obj.episodeNumber;

  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    errors.push('tmdb_id deve ser um número inteiro positivo.');
  }
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    errors.push('media_type deve ser "movie" ou "tv".');
  }
  if (!VALID_TYPES.has(playbackType)) {
    errors.push('playback_type inválido (use mp4, hls, embed, external ou personal).');
  }
  if (!VALID_STATUS.has(statusRaw)) {
    errors.push('status inválido (use active, inactive ou error).');
  }

  const urlCheck = validateSourceUrl(rawUrl, VALID_TYPES.has(playbackType) ? playbackType : 'mp4', extraTrustedDomains);
  if (!urlCheck.valid) {
    errors.push(urlCheck.error ?? 'URL inválida.');
  }

  if (errors.length > 0) {
    return { rowNumber, valid: false, errors };
  }

  return {
    rowNumber,
    valid: true,
    errors: [],
    data: {
      tmdbId,
      mediaType,
      seasonNumber: seasonVal !== undefined && seasonVal !== '' && seasonVal !== null ? Number(seasonVal) : null,
      episodeNumber: episodeVal !== undefined && episodeVal !== '' && episodeVal !== null ? Number(episodeVal) : null,
      title: obj.title ? sanitizeText(String(obj.title), 120) : null,
      url: urlCheck.normalizedUrl!,
      playbackType,
      language: sanitizeText(String(obj.language ?? 'pt-BR'), 16) || 'pt-BR',
      quality: sanitizeText(String(obj.quality ?? '1080p'), 16) || '1080p',
      serverName: sanitizeText(String(obj.server_name ?? obj.serverName ?? 'Servidor Autorizado'), 60) || 'Servidor Autorizado',
      subtitles: [],
      status: statusRaw,
      priority: Number.isFinite(priority) ? Math.min(Math.max(Math.round(priority), 1), 100) : 1,
      licenseNote: obj.license_note ? sanitizeText(String(obj.license_note), 200) : null,
    },
  };
}

export const videoSourceService = {
  async listAll(): Promise<VideoSourceRecord[]> {
    if (envConfig.isDemoMode) {
      return [...readDemoDb().videoSources].sort((a, b) => a.priority - b.priority);
    }

    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('video_sources')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) throw new Error('Falha ao carregar as fontes de vídeo.');
    return (data ?? []).map((r) => mapSourceRow(r as Record<string, unknown>));
  },

  async getPlayableKeySet(): Promise<Set<string>> {
    const all = await this.listAll();
    const set = new Set<string>();
    for (const s of all) {
      if (s.status === 'active') {
        set.add(`${s.mediaType}:${s.tmdbId}`);
      }
    }
    return set;
  },

  async findSources(
    tmdbId: number,
    mediaType: MediaType,
    seasonNumber?: number | null,
    episodeNumber?: number | null
  ): Promise<VideoSourceRecord[]> {
    const all = await this.listAll();
    return all
      .filter((s) => {
        if (s.status !== 'active') return false;
        if (s.tmdbId !== tmdbId || s.mediaType !== mediaType) return false;
        if (mediaType === 'tv' && seasonNumber && episodeNumber) {
          return s.seasonNumber === seasonNumber && s.episodeNumber === episodeNumber;
        }
        return true;
      })
      .sort((a, b) => a.priority - b.priority);
  },

  async create(input: VideoSourceInput, extraTrustedDomains: string[] = []): Promise<VideoSourceRecord> {
    const check = validateSourceUrl(input.url, input.playbackType, extraTrustedDomains);
    if (!check.valid) throw new Error(check.error);

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const now = new Date().toISOString();
      const record: VideoSourceRecord = {
        id: createId('src'),
        tmdbId: Number(input.tmdbId),
        mediaType: input.mediaType,
        seasonNumber: input.seasonNumber ?? null,
        episodeNumber: input.episodeNumber ?? null,
        title: input.title ? sanitizeText(input.title, 120) : null,
        url: check.normalizedUrl!,
        playbackType: input.playbackType,
        language: sanitizeText(input.language, 16) || 'pt-BR',
        quality: sanitizeText(input.quality, 16) || '1080p',
        serverName: sanitizeText(input.serverName, 60) || 'Servidor Autorizado',
        subtitles: input.subtitles ?? [],
        status: input.status ?? 'active',
        priority: input.priority ?? 1,
        licenseNote: input.licenseNote ? sanitizeText(input.licenseNote, 200) : null,
        createdAt: now,
        updatedAt: now,
      };
      db.videoSources.unshift(record);
      writeDemoDb(db);
      return record;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await supabase
      .from('video_sources')
      .insert({
        tmdb_id: input.tmdbId,
        media_type: input.mediaType,
        season_number: input.seasonNumber ?? null,
        episode_number: input.episodeNumber ?? null,
        title: input.title ?? null,
        url: check.normalizedUrl!,
        playback_type: input.playbackType,
        language: input.language,
        quality: input.quality,
        server_name: input.serverName,
        subtitles: input.subtitles ?? [],
        status: input.status ?? 'active',
        priority: input.priority ?? 1,
        license_note: input.licenseNote ?? null,
      })
      .select()
      .single();
    if (error || !data) throw new Error('Não foi possível salvar a fonte de vídeo.');
    return mapSourceRow(data as Record<string, unknown>);
  },

  async update(id: string, patch: Partial<VideoSourceInput>, extraTrustedDomains: string[] = []): Promise<VideoSourceRecord> {
    if (patch.url && patch.playbackType) {
      const check = validateSourceUrl(patch.url, patch.playbackType, extraTrustedDomains);
      if (!check.valid) throw new Error(check.error);
      patch.url = check.normalizedUrl;
    }

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const target = db.videoSources.find((s) => s.id === id);
      if (!target) throw new Error('Fonte não encontrada.');
      Object.assign(target, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      writeDemoDb(db);
      return { ...target };
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const updatePayload: Record<string, unknown> = {};
    if (patch.tmdbId !== undefined) updatePayload.tmdb_id = patch.tmdbId;
    if (patch.mediaType !== undefined) updatePayload.media_type = patch.mediaType;
    if (patch.seasonNumber !== undefined) updatePayload.season_number = patch.seasonNumber;
    if (patch.episodeNumber !== undefined) updatePayload.episode_number = patch.episodeNumber;
    if (patch.title !== undefined) updatePayload.title = patch.title;
    if (patch.url !== undefined) updatePayload.url = patch.url;
    if (patch.playbackType !== undefined) updatePayload.playback_type = patch.playbackType;
    if (patch.language !== undefined) updatePayload.language = patch.language;
    if (patch.quality !== undefined) updatePayload.quality = patch.quality;
    if (patch.serverName !== undefined) updatePayload.server_name = patch.serverName;
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.priority !== undefined) updatePayload.priority = patch.priority;
    if (patch.licenseNote !== undefined) updatePayload.license_note = patch.licenseNote;

    const { data, error } = await supabase
      .from('video_sources')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single();
    if (error || !data) throw new Error('Não foi possível atualizar a fonte.');
    return mapSourceRow(data as Record<string, unknown>);
  },

  async remove(id: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      db.videoSources = db.videoSources.filter((s) => s.id !== id);
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.from('video_sources').delete().eq('id', id);
    if (error) throw new Error('Não foi possível remover a fonte.');
  },

  async reportError(input: {
    sourceId: string | null;
    profileId: string | null;
    tmdbId: number;
    mediaType: MediaType;
    errorCode: string;
    errorMessage: string;
  }): Promise<void> {
    const cleanMsg = redactSensitiveText(sanitizeText(input.errorMessage, 260));
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const record: PlaybackErrorRecord = {
        id: createId('err'),
        sourceId: input.sourceId,
        profileId: input.profileId,
        tmdbId: input.tmdbId,
        mediaType: input.mediaType,
        errorCode: sanitizeText(input.errorCode, 40),
        errorMessage: cleanMsg,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      db.playbackErrors.unshift(record);
      if (db.playbackErrors.length > 100) db.playbackErrors.length = 100;
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('playback_errors').insert({
      source_id: input.sourceId,
      profile_id: input.profileId,
      tmdb_id: input.tmdbId,
      media_type: input.mediaType,
      error_code: sanitizeText(input.errorCode, 40),
      error_message: cleanMsg,
    });
  },
};
