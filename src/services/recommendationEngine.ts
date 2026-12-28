import type {
  ContentRatingRecord,
  FavoriteRecord,
  MediaItem,
  WatchHistoryRecord,
  WatchProgressRecord,
} from '@/types/catalog';

/**
 * Motor local de recomendações por pontuação (zero custo de IA externa).
 * Considera:
 * - Gêneros mais assistidos no histórico (+3 por ocorrência)
 * - Gêneros presentes nos favoritos (+4 por favorito)
 * - Avaliações positivas do perfil (>=4: +5, <=2: -4)
 * - Nota média e popularidade do título
 * - Exclui conteúdos já concluídos (>= 90%) para evitar repetição
 */
export function buildRecommendations(input: {
  candidates: MediaItem[];
  favorites: FavoriteRecord[];
  history: WatchHistoryRecord[];
  progress: WatchProgressRecord[];
  ratings: ContentRatingRecord[];
  limit?: number;
}): MediaItem[] {
  const { candidates, favorites, history, progress, ratings, limit = 16 } = input;

  const genreWeights = new Map<number, number>();
  const completedKeys = new Set<string>();
  const favoriteKeys = new Set<string>();

  for (const item of progress) {
    if (item.completed && item.mediaType === 'movie') {
      completedKeys.add(`${item.mediaType}:${item.tmdbId}`);
    }
  }

  for (const fav of favorites) {
    favoriteKeys.add(`${fav.mediaType}:${fav.tmdbId}`);
    for (const g of fav.genreIds) {
      genreWeights.set(g, (genreWeights.get(g) ?? 0) + 4);
    }
  }

  for (const h of history) {
    for (const g of h.genreIds) {
      genreWeights.set(g, (genreWeights.get(g) ?? 0) + 3);
    }
  }

  for (const r of ratings) {
    const delta = r.rating >= 4 ? 5 : r.rating === 3 ? 1 : -4;
    for (const g of r.genreIds) {
      genreWeights.set(g, (genreWeights.get(g) ?? 0) + delta);
    }
  }

  const seen = new Set<string>();
  const scored: Array<{ item: MediaItem; score: number }> = [];

  for (const item of candidates) {
    const key = `${item.mediaType}:${item.id}`;
    if (seen.has(key) || completedKeys.has(key)) continue;
    seen.add(key);

    let score = item.voteAverage * 1.4 + Math.min(item.popularity / 25, 4);

    for (const g of item.genreIds) {
      score += genreWeights.get(g) ?? 0;
    }

    // Não recomenda exatamente o que já está nos favoritos no topo
    if (favoriteKeys.has(key)) {
      score -= 3;
    }

    scored.push({ item, score });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}
