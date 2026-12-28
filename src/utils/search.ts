import type { MediaItem, SearchFilters } from '@/types/catalog';

/**
 * Normaliza acentos, cedilha e espaços extras para busca tolerante em pt-BR.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesNormalizedQuery(target: string, query: string): boolean {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;
  const normTarget = normalizeSearchText(target);
  if (normTarget.includes(normQuery)) return true;

  const tokens = normQuery.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return false;
  return tokens.every((token) => normTarget.includes(token));
}

export function applyCatalogFilters(
  items: MediaItem[],
  filters: SearchFilters,
  playableKeys: Set<string>
): MediaItem[] {
  let result = items.filter((item) => {
    if (filters.mediaType !== 'all' && item.mediaType !== filters.mediaType) {
      return false;
    }
    if (filters.genreId !== null && !item.genreIds.includes(filters.genreId)) {
      return false;
    }
    if (filters.year && item.releaseYear !== filters.year) {
      return false;
    }
    if (filters.minRating > 0 && item.voteAverage < filters.minRating) {
      return false;
    }
    if (filters.language !== 'all' && item.originalLanguage !== filters.language) {
      return false;
    }
    if (filters.onlyPlayable) {
      const key = `${item.mediaType}:${item.id}`;
      if (!playableKeys.has(key)) {
        return false;
      }
    }
    return true;
  });

  if (filters.sortBy === 'popularity') {
    result = [...result].sort((a, b) => b.popularity - a.popularity);
  } else if (filters.sortBy === 'rating') {
    result = [...result].sort((a, b) => b.voteAverage - a.voteAverage);
  } else if (filters.sortBy === 'newest') {
    result = [...result].sort((a, b) => {
      const yearA = Number.parseInt(a.releaseYear || '0', 10) || 0;
      const yearB = Number.parseInt(b.releaseYear || '0', 10) || 0;
      return yearB - yearA;
    });
  }

  return result;
}
