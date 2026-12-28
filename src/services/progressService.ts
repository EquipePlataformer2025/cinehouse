import { envConfig } from '@/config/env';
import { getSupabaseClient } from '@/lib/supabase';
import { createId, readDemoDb, writeDemoDb } from '@/services/storage/localDb';
import type {
  ContentRatingRecord,
  FavoriteRecord,
  MediaItem,
  WatchHistoryRecord,
  WatchProgressRecord,
} from '@/types/catalog';
import type { MediaType } from '@/types/database';

export const COMPLETION_THRESHOLD_PERCENT = 90;

export function calculatePercentWatched(currentSeconds: number, durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0;
  const pct = (Math.max(0, currentSeconds) / durationSeconds) * 100;
  return Number(Math.min(100, pct).toFixed(2));
}

export const progressService = {
  // ---------------- FAVORITOS (Minha Lista) ----------------
  async listFavorites(profileId: string): Promise<FavoriteRecord[]> {
    if (envConfig.isDemoMode) {
      return readDemoDb()
        .favorites.filter((f) => f.profileId === profileId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('favorites')
      .select('*')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      profileId: String(r.profile_id),
      tmdbId: Number(r.tmdb_id),
      mediaType: r.media_type as MediaType,
      title: String(r.title),
      posterPath: (r.poster_path as string | null) ?? null,
      backdropPath: (r.backdrop_path as string | null) ?? null,
      releaseYear: String(r.release_year ?? ''),
      voteAverage: Number(r.vote_average ?? 0),
      genreIds: Array.isArray(r.genre_ids) ? (r.genre_ids as number[]) : [],
      createdAt: String(r.created_at),
    }));
  },

  async toggleFavorite(profileId: string, item: MediaItem): Promise<boolean> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const idx = db.favorites.findIndex(
        (f) => f.profileId === profileId && f.tmdbId === item.id && f.mediaType === item.mediaType
      );
      if (idx >= 0) {
        db.favorites.splice(idx, 1);
        writeDemoDb(db);
        return false;
      }
      db.favorites.unshift({
        id: createId('fav'),
        profileId,
        tmdbId: item.id,
        mediaType: item.mediaType,
        title: item.title,
        posterPath: item.posterPath,
        backdropPath: item.backdropPath,
        releaseYear: item.releaseYear,
        voteAverage: item.voteAverage,
        genreIds: item.genreIds,
        createdAt: new Date().toISOString(),
      });
      writeDemoDb(db);
      return true;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { data: existing } = await supabase
      .from('favorites')
      .select('id')
      .eq('profile_id', profileId)
      .eq('tmdb_id', item.id)
      .eq('media_type', item.mediaType)
      .maybeSingle();

    if (existing?.id) {
      await supabase.from('favorites').delete().eq('id', existing.id);
      return false;
    }

    await supabase.from('favorites').insert({
      profile_id: profileId,
      tmdb_id: item.id,
      media_type: item.mediaType,
      title: item.title,
      poster_path: item.posterPath,
      backdrop_path: item.backdropPath,
      release_year: item.releaseYear,
      vote_average: item.voteAverage,
      genre_ids: item.genreIds,
    });
    return true;
  },

  // ---------------- PROGRESSO / CONTINUAR ASSISTINDO ----------------
  async listProgress(profileId: string): Promise<WatchProgressRecord[]> {
    if (envConfig.isDemoMode) {
      return readDemoDb()
        .watchProgress.filter((p) => p.profileId === profileId)
        .sort((a, b) => new Date(b.lastWatchedAt).getTime() - new Date(a.lastWatchedAt).getTime());
    }

    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('watch_progress')
      .select('*')
      .eq('profile_id', profileId)
      .order('last_watched_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      profileId: String(r.profile_id),
      tmdbId: Number(r.tmdb_id),
      mediaType: r.media_type as MediaType,
      seasonNumber: Number(r.season_number ?? 0),
      episodeNumber: Number(r.episode_number ?? 0),
      title: String(r.title),
      episodeTitle: (r.episode_title as string | null) ?? null,
      posterPath: (r.poster_path as string | null) ?? null,
      backdropPath: (r.backdrop_path as string | null) ?? null,
      currentSeconds: Number(r.current_seconds ?? 0),
      durationSeconds: Number(r.duration_seconds ?? 0),
      percentWatched: Number(r.percent_watched ?? 0),
      completed: Boolean(r.completed),
      dismissed: Boolean(r.dismissed),
      lastWatchedAt: String(r.last_watched_at),
    }));
  },

  async listContinueWatching(profileId: string): Promise<WatchProgressRecord[]> {
    const all = await this.listProgress(profileId);
    return all.filter((item) => !item.completed && !item.dismissed && item.currentSeconds > 1);
  },

  async getItemProgress(
    profileId: string,
    tmdbId: number,
    mediaType: MediaType,
    seasonNumber = 0,
    episodeNumber = 0
  ): Promise<WatchProgressRecord | null> {
    const all = await this.listProgress(profileId);
    return (
      all.find(
        (p) =>
          p.tmdbId === tmdbId &&
          p.mediaType === mediaType &&
          p.seasonNumber === seasonNumber &&
          p.episodeNumber === episodeNumber
      ) ?? null
    );
  },

  async saveProgress(input: {
    profileId: string;
    tmdbId: number;
    mediaType: MediaType;
    seasonNumber?: number;
    episodeNumber?: number;
    title: string;
    episodeTitle?: string | null;
    posterPath: string | null;
    backdropPath: string | null;
    currentSeconds: number;
    durationSeconds: number;
    genreIds?: number[];
    forceCompleted?: boolean;
  }): Promise<WatchProgressRecord> {
    const season = input.mediaType === 'tv' ? input.seasonNumber ?? 1 : 0;
    const episode = input.mediaType === 'tv' ? input.episodeNumber ?? 1 : 0;
    const pct = input.forceCompleted
      ? 100
      : calculatePercentWatched(input.currentSeconds, input.durationSeconds);
    const completed = Boolean(input.forceCompleted || pct >= COMPLETION_THRESHOLD_PERCENT);
    const now = new Date().toISOString();

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      let record = db.watchProgress.find(
        (p) =>
          p.profileId === input.profileId &&
          p.tmdbId === input.tmdbId &&
          p.mediaType === input.mediaType &&
          p.seasonNumber === season &&
          p.episodeNumber === episode
      );
      if (record) {
        record.currentSeconds = input.currentSeconds;
        record.durationSeconds = input.durationSeconds;
        record.percentWatched = pct;
        record.completed = completed;
        record.dismissed = false;
        record.lastWatchedAt = now;
        if (input.episodeTitle) record.episodeTitle = input.episodeTitle;
      } else {
        record = {
          id: createId('prog'),
          profileId: input.profileId,
          tmdbId: input.tmdbId,
          mediaType: input.mediaType,
          seasonNumber: season,
          episodeNumber: episode,
          title: input.title,
          episodeTitle: input.episodeTitle ?? null,
          posterPath: input.posterPath,
          backdropPath: input.backdropPath,
          currentSeconds: input.currentSeconds,
          durationSeconds: input.durationSeconds,
          percentWatched: pct,
          completed,
          dismissed: false,
          lastWatchedAt: now,
        };
        db.watchProgress.unshift(record);
      }

      // Atualiza histórico recente sem duplicar entrada consecutiva
      const recent = db.watchHistory.find(
        (h) =>
          h.profileId === input.profileId &&
          h.tmdbId === input.tmdbId &&
          h.mediaType === input.mediaType &&
          (h.seasonNumber ?? 0) === season &&
          (h.episodeNumber ?? 0) === episode
      );
      if (recent) {
        recent.watchedAt = now;
      } else {
        db.watchHistory.unshift({
          id: createId('hist'),
          profileId: input.profileId,
          tmdbId: input.tmdbId,
          mediaType: input.mediaType,
          seasonNumber: input.mediaType === 'tv' ? season : null,
          episodeNumber: input.mediaType === 'tv' ? episode : null,
          title: input.title,
          posterPath: input.posterPath,
          genreIds: input.genreIds ?? [],
          watchedAt: now,
        });
      }
      writeDemoDb(db);
      return { ...record };
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await supabase
      .from('watch_progress')
      .upsert(
        {
          profile_id: input.profileId,
          tmdb_id: input.tmdbId,
          media_type: input.mediaType,
          season_number: season,
          episode_number: episode,
          title: input.title,
          episode_title: input.episodeTitle ?? null,
          poster_path: input.posterPath,
          backdrop_path: input.backdropPath,
          current_seconds: input.currentSeconds,
          duration_seconds: input.durationSeconds,
          percent_watched: pct,
          completed,
          dismissed: false,
          last_watched_at: now,
        },
        { onConflict: 'profile_id,tmdb_id,media_type,season_number,episode_number' }
      )
      .select()
      .single();

    await supabase.from('watch_history').insert({
      profile_id: input.profileId,
      tmdb_id: input.tmdbId,
      media_type: input.mediaType,
      season_number: input.mediaType === 'tv' ? season : null,
      episode_number: input.mediaType === 'tv' ? episode : null,
      title: input.title,
      poster_path: input.posterPath,
      genre_ids: input.genreIds ?? [],
      watched_at: now,
    });

    if (error || !data) throw new Error('Falha ao salvar progresso.');
    return {
      id: String(data.id),
      profileId: input.profileId,
      tmdbId: input.tmdbId,
      mediaType: input.mediaType,
      seasonNumber: season,
      episodeNumber: episode,
      title: input.title,
      episodeTitle: input.episodeTitle ?? null,
      posterPath: input.posterPath,
      backdropPath: input.backdropPath,
      currentSeconds: input.currentSeconds,
      durationSeconds: input.durationSeconds,
      percentWatched: pct,
      completed,
      dismissed: false,
      lastWatchedAt: now,
    };
  },

  async dismissContinueWatching(progressId: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const target = db.watchProgress.find((p) => p.id === progressId);
      if (target) target.dismissed = true;
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('watch_progress').update({ dismissed: true }).eq('id', progressId);
  },

  // ---------------- HISTÓRICO & AVALIAÇÕES ----------------
  async listHistory(profileId: string): Promise<WatchHistoryRecord[]> {
    if (envConfig.isDemoMode) {
      return readDemoDb()
        .watchHistory.filter((h) => h.profileId === profileId)
        .sort((a, b) => new Date(b.watchedAt).getTime() - new Date(a.watchedAt).getTime());
    }
    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from('watch_history')
      .select('*')
      .eq('profile_id', profileId)
      .order('watched_at', { ascending: false })
      .limit(100);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      profileId: String(r.profile_id),
      tmdbId: Number(r.tmdb_id),
      mediaType: r.media_type as MediaType,
      seasonNumber: (r.season_number as number | null) ?? null,
      episodeNumber: (r.episode_number as number | null) ?? null,
      title: String(r.title),
      posterPath: (r.poster_path as string | null) ?? null,
      genreIds: Array.isArray(r.genre_ids) ? (r.genre_ids as number[]) : [],
      watchedAt: String(r.watched_at),
    }));
  },

  async clearHistory(profileId: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      db.watchHistory = db.watchHistory.filter((h) => h.profileId !== profileId);
      db.watchProgress = db.watchProgress.filter((p) => p.profileId !== profileId);
      db.searchHistory = db.searchHistory.filter((s) => s.profileId !== profileId);
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) return;
    await Promise.all([
      supabase.from('watch_history').delete().eq('profile_id', profileId),
      supabase.from('watch_progress').delete().eq('profile_id', profileId),
      supabase.from('search_history').delete().eq('profile_id', profileId),
    ]);
  },

  async listRatings(profileId: string): Promise<ContentRatingRecord[]> {
    if (envConfig.isDemoMode) {
      return readDemoDb().ratings.filter((r) => r.profileId === profileId);
    }
    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data } = await supabase.from('content_ratings').select('*').eq('profile_id', profileId);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      profileId: String(r.profile_id),
      tmdbId: Number(r.tmdb_id),
      mediaType: r.media_type as MediaType,
      rating: Number(r.rating),
      genreIds: Array.isArray(r.genre_ids) ? (r.genre_ids as number[]) : [],
      updatedAt: String(r.updated_at),
    }));
  },

  async setRating(profileId: string, item: MediaItem, rating: number): Promise<void> {
    const clamped = Math.min(Math.max(Math.round(rating), 1), 5);
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const existing = db.ratings.find(
        (r) => r.profileId === profileId && r.tmdbId === item.id && r.mediaType === item.mediaType
      );
      const now = new Date().toISOString();
      if (existing) {
        existing.rating = clamped;
        existing.updatedAt = now;
      } else {
        db.ratings.push({
          id: createId('rate'),
          profileId,
          tmdbId: item.id,
          mediaType: item.mediaType,
          rating: clamped,
          genreIds: item.genreIds,
          updatedAt: now,
        });
      }
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('content_ratings').upsert(
      {
        profile_id: profileId,
        tmdb_id: item.id,
        media_type: item.mediaType,
        rating: clamped,
        genre_ids: item.genreIds,
      },
      { onConflict: 'profile_id,tmdb_id,media_type' }
    );
  },

  // ---------------- HISTÓRICO DE PESQUISA ----------------
  async listSearchHistory(profileId: string): Promise<string[]> {
    if (envConfig.isDemoMode) {
      return readDemoDb()
        .searchHistory.filter((s) => s.profileId === profileId)
        .sort((a, b) => new Date(b.searchedAt).getTime() - new Date(a.searchedAt).getTime())
        .slice(0, 10)
        .map((s) => s.query);
    }
    const supabase = getSupabaseClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from('search_history')
      .select('query')
      .eq('profile_id', profileId)
      .order('searched_at', { ascending: false })
      .limit(10);
    return (data ?? []).map((r) => String(r.query));
  },

  async saveSearchQuery(profileId: string, query: string): Promise<void> {
    const clean = query.trim().slice(0, 120);
    if (clean.length < 2) return;
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      db.searchHistory = db.searchHistory.filter(
        (s) => !(s.profileId === profileId && s.query.toLowerCase() === clean.toLowerCase())
      );
      db.searchHistory.unshift({
        id: createId('srch'),
        profileId,
        query: clean,
        searchedAt: new Date().toISOString(),
      });
      writeDemoDb(db);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('search_history').upsert(
      { profile_id: profileId, query: clean, searched_at: new Date().toISOString() },
      { onConflict: 'profile_id,query' }
    );
  },

  async removeSearchQuery(profileId: string, query: string): Promise<void> {
    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      db.searchHistory = db.searchHistory.filter(
        (s) => !(s.profileId === profileId && s.query === query)
      );
      writeDemoDb(db);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from('search_history').delete().eq('profile_id', profileId).eq('query', query);
  },
};
