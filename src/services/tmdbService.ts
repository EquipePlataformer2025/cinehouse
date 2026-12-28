import { KIDS_DISALLOWED_GENRES, MATURITY_ORDER } from '@/config/constants';
import { envConfig } from '@/config/env';
import { AUTHORIZED_CATALOG_DETAILS, AUTHORIZED_CATALOG_ITEMS, searchLocalPeople } from '@/data/authorizedCatalog';
import type { Profile } from '@/types/auth';
import type {
  Episode,
  MediaDetails,
  MediaItem,
  PaginatedResult,
  PersonSearchResult,
  SeasonSummary,
} from '@/types/catalog';
import type { MaturityRating, MediaType } from '@/types/database';
import { formatYear } from '@/utils/format';
import { matchesNormalizedQuery } from '@/utils/search';

let tmdbAvailability: 'unknown' | 'available' | 'unavailable' = 'unknown';

function normalizeRating(raw?: string | null): MaturityRating {
  if (!raw) return '12';
  const cleaned = raw.toUpperCase().trim();
  if (cleaned === 'L' || cleaned === 'G' || cleaned === 'TV-G' || cleaned === 'TV-Y') return 'L';
  if (cleaned === '10' || cleaned === 'PG' || cleaned === 'TV-Y7') return '10';
  if (cleaned === '12' || cleaned === 'PG-13' || cleaned === 'TV-PG') return '12';
  if (cleaned === '14' || cleaned === 'TV-14') return '14';
  if (cleaned === '16' || cleaned === 'R') return '16';
  if (cleaned === '18' || cleaned === 'NC-17' || cleaned === 'TV-MA') return '18';
  return '12';
}

function mapTmdbItem(raw: Record<string, unknown>, fallbackType?: MediaType): MediaItem {
  const mediaType = (raw.media_type === 'tv' || raw.media_type === 'movie'
    ? raw.media_type
    : fallbackType ?? (raw.first_air_date ? 'tv' : 'movie')) as MediaType;
  const releaseDate = String(raw.release_date ?? raw.first_air_date ?? '') || null;
  const originCountry = Array.isArray(raw.origin_country) ? (raw.origin_country as string[]) : undefined;
  const originalLanguage = String(raw.original_language ?? 'en');
  const isAdult = Boolean(raw.adult);

  return {
    id: Number(raw.id),
    mediaType,
    title: String(raw.title ?? raw.name ?? 'Sem título'),
    originalTitle: String(raw.original_title ?? raw.original_name ?? ''),
    overview: String(raw.overview ?? '').trim() || 'Sinopse indisponível no momento.',
    posterPath: (raw.poster_path as string | null) ?? null,
    backdropPath: (raw.backdrop_path as string | null) ?? null,
    releaseDate,
    releaseYear: formatYear(releaseDate),
    voteAverage: Number(Number(raw.vote_average ?? 0).toFixed(1)),
    popularity: Number(raw.popularity ?? 0),
    genreIds: Array.isArray(raw.genre_ids) ? (raw.genre_ids as number[]) : [],
    originalLanguage,
    originCountry,
    certification: isAdult ? '18' : '12',
    isBrazilian: originalLanguage === 'pt' || Boolean(originCountry?.includes('BR')),
  };
}

async function fetchTmdbJson<T>(
  endpoint: string,
  params: Record<string, string | number | undefined> = {},
  signal?: AbortSignal
): Promise<T | null> {
  if (tmdbAvailability === 'unavailable') return null;

  const url = new URL(`${envConfig.tmdbProxyBase}/${endpoint.replace(/^\/+/, '')}`, window.location.origin);
  url.searchParams.set('language', 'pt-BR');
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  });

  try {
    const res = await fetch(url.toString(), { signal });
    if (res.status === 503 || res.status === 404) {
      if (res.status === 503) tmdbAvailability = 'unavailable';
      return null;
    }
    if (!res.ok) return null;
    tmdbAvailability = 'available';
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return null;
  }
}

export function filterForProfile(items: MediaItem[], profile: Profile | null): MediaItem[] {
  if (!profile || !profile.isKids) {
    if (!profile) return items;
    const maxOrder = MATURITY_ORDER[profile.maturityLimit];
    return items.filter((item) => MATURITY_ORDER[item.certification] <= maxOrder);
  }
  const maxKidsOrder = MATURITY_ORDER['10'];
  return items.filter((item) => {
    if (MATURITY_ORDER[item.certification] > maxKidsOrder) return false;
    if (item.genreIds.some((g) => KIDS_DISALLOWED_GENRES.has(g))) return false;
    return true;
  });
}

export const tmdbService = {
  isTmdbActive(): boolean {
    return tmdbAvailability === 'available';
  },

  resetAvailabilityCache(): void {
    tmdbAvailability = 'unknown';
  },

  async getTrending(mediaType: 'all' | MediaType = 'all', page = 1, signal?: AbortSignal): Promise<PaginatedResult<MediaItem>> {
    const data = await fetchTmdbJson<{ page: number; total_pages: number; total_results: number; results: Record<string, unknown>[] }>(
      `trending/${mediaType}/day`,
      { page },
      signal
    );
    if (data?.results) {
      return {
        page: data.page,
        totalPages: Math.min(data.total_pages, 50),
        totalResults: data.total_results,
        results: data.results
          .filter((r) => r.media_type !== 'person')
          .map((r) => mapTmdbItem(r, mediaType === 'all' ? undefined : mediaType)),
        source: 'tmdb',
      };
    }

    const local = [...AUTHORIZED_CATALOG_ITEMS]
      .filter((item) => mediaType === 'all' || item.mediaType === mediaType)
      .sort((a, b) => b.popularity - a.popularity);
    return { page: 1, totalPages: 1, totalResults: local.length, results: local, source: 'local' };
  },

  async getPopular(mediaType: MediaType, page = 1, signal?: AbortSignal): Promise<PaginatedResult<MediaItem>> {
    const data = await fetchTmdbJson<{ page: number; total_pages: number; total_results: number; results: Record<string, unknown>[] }>(
      `${mediaType}/popular`,
      { page },
      signal
    );
    if (data?.results) {
      return {
        page: data.page,
        totalPages: Math.min(data.total_pages, 50),
        totalResults: data.total_results,
        results: data.results.map((r) => mapTmdbItem(r, mediaType)),
        source: 'tmdb',
      };
    }

    const local = AUTHORIZED_CATALOG_ITEMS.filter((i) => i.mediaType === mediaType).sort(
      (a, b) => b.popularity - a.popularity
    );
    return { page: 1, totalPages: 1, totalResults: local.length, results: local, source: 'local' };
  },

  async getTopRated(mediaType: MediaType, page = 1, signal?: AbortSignal): Promise<PaginatedResult<MediaItem>> {
    const data = await fetchTmdbJson<{ page: number; total_pages: number; total_results: number; results: Record<string, unknown>[] }>(
      `${mediaType}/top_rated`,
      { page },
      signal
    );
    if (data?.results) {
      return {
        page: data.page,
        totalPages: Math.min(data.total_pages, 50),
        totalResults: data.total_results,
        results: data.results.map((r) => mapTmdbItem(r, mediaType)),
        source: 'tmdb',
      };
    }

    const local = AUTHORIZED_CATALOG_ITEMS.filter((i) => i.mediaType === mediaType).sort(
      (a, b) => b.voteAverage - a.voteAverage
    );
    return { page: 1, totalPages: 1, totalResults: local.length, results: local, source: 'local' };
  },

  async getNowPlaying(page = 1, signal?: AbortSignal): Promise<PaginatedResult<MediaItem>> {
    const data = await fetchTmdbJson<{ page: number; total_pages: number; total_results: number; results: Record<string, unknown>[] }>(
      'movie/now_playing',
      { page },
      signal
    );
    if (data?.results) {
      return {
        page: data.page,
        totalPages: Math.min(data.total_pages, 50),
        totalResults: data.total_results,
        results: data.results.map((r) => mapTmdbItem(r, 'movie')),
        source: 'tmdb',
      };
    }

    const local = [...AUTHORIZED_CATALOG_ITEMS].sort(
      (a, b) => (Number(b.releaseYear) || 0) - (Number(a.releaseYear) || 0)
    );
    return { page: 1, totalPages: 1, totalResults: local.length, results: local, source: 'local' };
  },

  async discover(
    mediaType: MediaType,
    options: {
      genreId?: number;
      year?: string;
      originCountry?: string;
      sortBy?: string;
      page?: number;
      language?: string;
      minVote?: number;
    },
    signal?: AbortSignal
  ): Promise<PaginatedResult<MediaItem>> {
    const data = await fetchTmdbJson<{ page: number; total_pages: number; total_results: number; results: Record<string, unknown>[] }>(
      `discover/${mediaType}`,
      {
        with_genres: options.genreId,
        primary_release_year: mediaType === 'movie' ? options.year : undefined,
        first_air_date_year: mediaType === 'tv' ? options.year : undefined,
        with_origin_country: options.originCountry,
        with_original_language: options.language,
        'vote_average.gte': options.minVote,
        sort_by: options.sortBy ?? 'popularity.desc',
        page: options.page ?? 1,
      },
      signal
    );
    if (data?.results) {
      return {
        page: data.page,
        totalPages: Math.min(data.total_pages, 50),
        totalResults: data.total_results,
        results: data.results.map((r) => mapTmdbItem(r, mediaType)),
        source: 'tmdb',
      };
    }

    let local = AUTHORIZED_CATALOG_ITEMS.filter((item) => item.mediaType === mediaType);
    if (options.genreId) {
      local = local.filter((item) => item.genreIds.includes(options.genreId!));
    }
    if (options.originCountry === 'BR') {
      local = AUTHORIZED_CATALOG_ITEMS.filter((item) => item.isBrazilian);
    }
    if (options.year) {
      local = local.filter((item) => item.releaseYear === options.year);
    }
    if (options.language) {
      local = local.filter((item) => item.originalLanguage === options.language);
    }
    if (options.minVote) {
      local = local.filter((item) => item.voteAverage >= options.minVote!);
    }
    return { page: 1, totalPages: 1, totalResults: local.length, results: local, source: 'local' };
  },

  async searchMulti(
    query: string,
    page = 1,
    signal?: AbortSignal
  ): Promise<{ items: MediaItem[]; people: PersonSearchResult[]; source: 'tmdb' | 'local' }> {
    const clean = query.trim();
    if (!clean) {
      const trending = await this.getTrending('all', page, signal);
      return { items: trending.results, people: [], source: trending.source };
    }

    const data = await fetchTmdbJson<{ results: Record<string, unknown>[] }>(
      'search/multi',
      { query: clean, page, include_adult: 'false' },
      signal
    );
    if (data?.results) {
      const items: MediaItem[] = [];
      const seenKeys = new Set<string>();
      const people: PersonSearchResult[] = [];
      for (const entry of data.results) {
        if (entry.media_type === 'person') {
          const knownFor = Array.isArray(entry.known_for)
            ? (entry.known_for as Record<string, unknown>[])
                .filter((k) => k.media_type === 'movie' || k.media_type === 'tv')
                .map((k) => mapTmdbItem(k))
            : [];
          people.push({
            id: Number(entry.id),
            name: String(entry.name ?? ''),
            profilePath: (entry.profile_path as string | null) ?? null,
            knownForDepartment: String(entry.known_for_department ?? 'Atuação'),
            knownFor,
          });
        } else if (entry.media_type === 'movie' || entry.media_type === 'tv') {
          const mapped = mapTmdbItem(entry);
          const key = `${mapped.mediaType}:${mapped.id}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            items.push(mapped);
          }
        }
      }
      // Preserva também títulos abertos de demonstração local cujo título combine com a busca
      for (const localItem of AUTHORIZED_CATALOG_ITEMS) {
        const key = `${localItem.mediaType}:${localItem.id}`;
        if (!seenKeys.has(key) && matchesNormalizedQuery(localItem.title, clean)) {
          seenKeys.add(key);
          items.push(localItem);
        }
      }
      return { items, people, source: 'tmdb' };
    }

    const matchedItems = AUTHORIZED_CATALOG_ITEMS.filter(
      (item) =>
        matchesNormalizedQuery(item.title, clean) ||
        matchesNormalizedQuery(item.overview, clean)
    );
    const people = searchLocalPeople(clean);
    // Se achou atores, inclui suas obras relacionadas nos resultados
    const combinedMap = new Map<string, MediaItem>();
    for (const item of matchedItems) combinedMap.set(`${item.mediaType}:${item.id}`, item);
    for (const person of people) {
      for (const work of person.knownFor) {
        combinedMap.set(`${work.mediaType}:${work.id}`, work);
      }
    }
    return { items: Array.from(combinedMap.values()), people, source: 'local' };
  },

  async getDetails(mediaType: MediaType, id: number, signal?: AbortSignal): Promise<MediaDetails | null> {
    const append =
      mediaType === 'movie'
        ? 'credits,videos,recommendations,similar,release_dates,watch/providers'
        : 'credits,videos,recommendations,similar,content_ratings,watch/providers';

    const data = await fetchTmdbJson<Record<string, unknown>>(
      `${mediaType}/${id}`,
      {
        append_to_response: append,
        include_video_language: 'pt-BR,pt,en,null',
      },
      signal
    );

    if (data && data.id) {
      const base = mapTmdbItem(data, mediaType);
      const genres = Array.isArray(data.genres) ? (data.genres as { id: number; name: string }[]) : [];
      const credits = (data.credits as { cast?: Record<string, unknown>[]; crew?: Record<string, unknown>[] }) ?? {};
      const videos = (data.videos as { results?: Record<string, unknown>[] })?.results ?? [];
      const recs = ((data.recommendations as { results?: Record<string, unknown>[] })?.results ?? []).map((r) =>
        mapTmdbItem(r, mediaType)
      );
      const sim = ((data.similar as { results?: Record<string, unknown>[] })?.results ?? []).map((r) =>
        mapTmdbItem(r, mediaType)
      );

      let certification: MaturityRating = base.certification;
      if (mediaType === 'movie') {
        const rd = (data.release_dates as { results?: { iso_3166_1: string; release_dates: { certification: string }[] }[] })?.results ?? [];
        const br = rd.find((r) => r.iso_3166_1 === 'BR')?.release_dates?.find((c) => c.certification)?.certification;
        const us = rd.find((r) => r.iso_3166_1 === 'US')?.release_dates?.find((c) => c.certification)?.certification;
        certification = normalizeRating(br ?? us);
      } else {
        const cr = (data.content_ratings as { results?: { iso_3166_1: string; rating: string }[] })?.results ?? [];
        const br = cr.find((r) => r.iso_3166_1 === 'BR')?.rating;
        const us = cr.find((r) => r.iso_3166_1 === 'US')?.rating;
        certification = normalizeRating(br ?? us);
      }

      const seasonsRaw = Array.isArray(data.seasons) ? (data.seasons as Record<string, unknown>[]) : [];
      const seasons: SeasonSummary[] | undefined =
        mediaType === 'tv'
          ? seasonsRaw
              .filter((s) => Number(s.season_number) > 0)
              .map((s) => ({
                id: Number(s.id),
                seasonNumber: Number(s.season_number),
                name: String(s.name ?? `Temporada ${s.season_number}`),
                overview: String(s.overview ?? ''),
                episodeCount: Number(s.episode_count ?? 0),
                posterPath: (s.poster_path as string | null) ?? null,
                airDate: (s.air_date as string | null) ?? null,
              }))
          : undefined;

      const brProviders = (
        data['watch/providers'] as {
          results?: {
            BR?: {
              link?: string;
              free?: Array<{ provider_id: number; provider_name: string; logo_path: string | null }>;
              ads?: Array<{ provider_id: number; provider_name: string; logo_path: string | null }>;
              flatrate?: Array<{ provider_id: number; provider_name: string; logo_path: string | null }>;
              rent?: Array<{ provider_id: number; provider_name: string; logo_path: string | null }>;
            };
          };
        }
      )?.results?.BR;

      const providerSeen = new Set<number>();
      const watchProviders: NonNullable<MediaDetails['watchProviders']> = [];
      const pushProviders = (
        list: Array<{ provider_id: number; provider_name: string; logo_path: string | null }> | undefined,
        tier: 'free' | 'flatrate' | 'rent'
      ) => {
        for (const p of list ?? []) {
          if (watchProviders.length >= 8 || providerSeen.has(p.provider_id)) continue;
          providerSeen.add(p.provider_id);
          watchProviders.push({
            id: p.provider_id,
            name: p.provider_name,
            logoPath: p.logo_path ?? null,
            tier,
          });
        }
      };
      pushProviders(brProviders?.free, 'free');
      pushProviders(brProviders?.ads, 'free');
      pushProviders(brProviders?.flatrate, 'flatrate');
      pushProviders(brProviders?.rent, 'rent');

      const watchProvidersLabel = watchProviders.length
        ? watchProviders.map((p) => p.name).slice(0, 3).join(', ')
        : undefined;
      const watchProviderLink = brProviders?.link ?? null;

      const sortedTrailers = [...videos]
        .filter((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
        .sort((a, b) => {
          const langScore = (x: Record<string, unknown>) =>
            String(x.iso_639_1 ?? '').startsWith('pt') ? 2 : String(x.iso_639_1 ?? '') === 'en' ? 1 : 0;
          const lDiff = langScore(b) - langScore(a);
          if (lDiff !== 0) return lDiff;
          if (Boolean(b.official) !== Boolean(a.official)) return b.official ? 1 : -1;
          if (b.type !== a.type) return b.type === 'Trailer' ? 1 : -1;
          return 0;
        })
        .map((v) => ({
          id: String(v.id),
          key: String(v.key),
          name: String(v.name ?? 'Trailer'),
          site: String(v.site),
          type: String(v.type),
          official: Boolean(v.official),
        }));

      return {
        ...base,
        genreIds: genres.map((g) => g.id),
        genres,
        certification,
        tagline: String(data.tagline ?? ''),
        runtime:
          mediaType === 'movie'
            ? Number(data.runtime ?? 0) || undefined
            : Array.isArray(data.episode_run_time)
              ? Number(data.episode_run_time[0] ?? 0) || undefined
              : undefined,
        numberOfSeasons: Number(data.number_of_seasons ?? seasons?.length ?? 0) || undefined,
        cast: (credits.cast ?? []).slice(0, 12).map((c) => ({
          id: Number(c.id),
          name: String(c.name ?? ''),
          character: String(c.character ?? ''),
          profilePath: (c.profile_path as string | null) ?? null,
        })),
        directors: (credits.crew ?? [])
          .filter((c) => c.job === 'Director' || c.job === 'Creator')
          .map((c) => String(c.name ?? ''))
          .slice(0, 3),
        trailers: sortedTrailers,
        seasons,
        recommendations: recs.slice(0, 12),
        similar: sim.slice(0, 12),
        watchProvidersLabel,
        watchProviders,
        watchProviderLink,
      };
    }

    return (
      AUTHORIZED_CATALOG_DETAILS.find((item) => item.id === id && item.mediaType === mediaType) ?? null
    );
  },

  async getSeasonEpisodes(tvId: number, seasonNumber: number, signal?: AbortSignal): Promise<Episode[]> {
    const data = await fetchTmdbJson<{ episodes?: Record<string, unknown>[] }>(
      `tv/${tvId}/season/${seasonNumber}`,
      {},
      signal
    );
    if (data?.episodes) {
      return data.episodes.map((ep) => ({
        id: Number(ep.id),
        episodeNumber: Number(ep.episode_number),
        seasonNumber: Number(ep.season_number),
        name: String(ep.name ?? `Episódio ${ep.episode_number}`),
        overview: String(ep.overview ?? 'Descrição indisponível.').trim() || 'Descrição indisponível.',
        stillPath: (ep.still_path as string | null) ?? null,
        airDate: (ep.air_date as string | null) ?? null,
        runtime: Number(ep.runtime ?? 0),
      }));
    }

    const local = AUTHORIZED_CATALOG_DETAILS.find((d) => d.id === tvId && d.mediaType === 'tv');
    return local?.seasons?.find((s) => s.seasonNumber === seasonNumber)?.episodes ?? [];
  },
};
