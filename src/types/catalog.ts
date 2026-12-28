import type { MaturityRating, MediaType } from './database';

export interface Genre {
  id: number;
  name: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
}

export interface VideoTrailer {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
}

export interface Episode {
  id: number;
  episodeNumber: number;
  seasonNumber: number;
  name: string;
  overview: string;
  stillPath: string | null;
  airDate: string | null;
  runtime: number;
}

export interface SeasonSummary {
  id: number;
  seasonNumber: number;
  name: string;
  overview: string;
  episodeCount: number;
  posterPath: string | null;
  airDate: string | null;
  episodes?: Episode[];
}

export interface MediaItem {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle?: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  releaseYear: string;
  voteAverage: number;
  popularity: number;
  genreIds: number[];
  originalLanguage: string;
  originCountry?: string[];
  certification: MaturityRating;
  runtime?: number;
  numberOfSeasons?: number;
  isBrazilian?: boolean;
  isCatalogHighlight?: boolean;
}

export interface WatchProviderInfo {
  id: number;
  name: string;
  logoPath: string | null;
  tier: 'free' | 'flatrate' | 'rent';
}

export interface MediaDetails extends MediaItem {
  tagline?: string;
  genres: Genre[];
  cast: CastMember[];
  directors: string[];
  trailers: VideoTrailer[];
  seasons?: SeasonSummary[];
  recommendations: MediaItem[];
  similar: MediaItem[];
  watchProvidersLabel?: string;
  watchProviders?: WatchProviderInfo[];
  watchProviderLink?: string | null;
  licenseNote?: string;
}

export interface PersonSearchResult {
  id: number;
  name: string;
  profilePath: string | null;
  knownForDepartment: string;
  knownFor: MediaItem[];
}

export interface PaginatedResult<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
  source: 'tmdb' | 'local';
}

export interface SearchFilters {
  genreId: number | null;
  year: string;
  minRating: number;
  sortBy: 'relevance' | 'popularity' | 'rating' | 'newest';
  mediaType: 'all' | MediaType;
  language: 'all' | 'pt' | 'en' | 'es' | 'ja' | 'ko';
  onlyPlayable: boolean;
}

export interface FavoriteRecord {
  id: string;
  profileId: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseYear: string;
  voteAverage: number;
  genreIds: number[];
  createdAt: string;
}

export interface WatchProgressRecord {
  id: string;
  profileId: string;
  tmdbId: number;
  mediaType: MediaType;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  episodeTitle?: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  currentSeconds: number;
  durationSeconds: number;
  percentWatched: number;
  completed: boolean;
  dismissed: boolean;
  lastWatchedAt: string;
}

export interface WatchHistoryRecord {
  id: string;
  profileId: string;
  tmdbId: number;
  mediaType: MediaType;
  seasonNumber: number | null;
  episodeNumber: number | null;
  title: string;
  posterPath: string | null;
  genreIds: number[];
  watchedAt: string;
}

export interface ContentRatingRecord {
  id: string;
  profileId: string;
  tmdbId: number;
  mediaType: MediaType;
  rating: number;
  genreIds: number[];
  updatedAt: string;
}

export interface FeaturedContentRecord {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  overview: string;
  backdropPath: string | null;
  posterPath: string | null;
  releaseYear: string;
  sortOrder: number;
  active: boolean;
}
