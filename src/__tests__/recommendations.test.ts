import { describe, expect, it } from 'vitest';
import { AUTHORIZED_CATALOG_ITEMS } from '@/data/authorizedCatalog';
import { buildRecommendations } from '@/services/recommendationEngine';

describe('motor de recomendações local', () => {
  it('prioriza gêneros favoritados e exclui filmes já concluídos (>= 90%)', () => {
    const recs = buildRecommendations({
      candidates: AUTHORIZED_CATALOG_ITEMS,
      favorites: [
        {
          id: 'f1',
          profileId: 'p1',
          tmdbId: 10378,
          mediaType: 'movie',
          title: 'Big Buck Bunny',
          posterPath: null,
          backdropPath: null,
          releaseYear: '2008',
          voteAverage: 8.4,
          genreIds: [16, 10751],
          createdAt: new Date().toISOString(),
        },
      ],
      history: [],
      progress: [
        {
          id: 'pr1',
          profileId: 'p1',
          tmdbId: 45745,
          mediaType: 'movie',
          seasonNumber: 0,
          episodeNumber: 0,
          title: 'Sintel',
          posterPath: null,
          backdropPath: null,
          currentSeconds: 95,
          durationSeconds: 100,
          percentWatched: 95,
          completed: true,
          dismissed: false,
          lastWatchedAt: new Date().toISOString(),
        },
      ],
      ratings: [
        {
          id: 'r1',
          profileId: 'p1',
          tmdbId: 900109,
          mediaType: 'tv',
          rating: 5,
          genreIds: [16, 35],
          updatedAt: new Date().toISOString(),
        },
      ],
    });

    expect(recs.some((item) => item.id === 45745)).toBe(false);
    expect(recs[0]?.genreIds.includes(16)).toBe(true);
  });
});
