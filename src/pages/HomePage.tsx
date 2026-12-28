import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HeroBanner } from '@/components/catalog/HeroBanner';
import { ContentCarousel } from '@/components/catalog/ContentCarousel';
import { LazyCarouselSection } from '@/components/catalog/LazyCarouselSection';
import { HeroSkeleton } from '@/components/ui/Skeleton';
import { adminService } from '@/services/adminService';
import { progressService } from '@/services/progressService';
import { buildRecommendations } from '@/services/recommendationEngine';
import { filterForProfile, tmdbService } from '@/services/tmdbService';
import { videoSourceService } from '@/services/videoSourceService';
import { useProfileStore } from '@/stores/useProfileStore';
import { useUIStore } from '@/stores/useUIStore';
import type { MediaItem } from '@/types/catalog';

interface GenreRowConfig {
  id: string;
  title: string;
  mediaType: 'movie' | 'tv';
  genreId?: number;
  originCountry?: string;
}

const GENRE_ROWS: GenreRowConfig[] = [
  { id: 'acao', title: 'Ação', mediaType: 'movie', genreId: 28 },
  { id: 'comedia', title: 'Comédia', mediaType: 'movie', genreId: 35 },
  { id: 'terror', title: 'Terror', mediaType: 'movie', genreId: 27 },
  { id: 'suspense', title: 'Suspense', mediaType: 'movie', genreId: 53 },
  { id: 'ficcao', title: 'Ficção científica', mediaType: 'movie', genreId: 878 },
  { id: 'romance', title: 'Romance', mediaType: 'movie', genreId: 10749 },
  { id: 'animacoes', title: 'Animações', mediaType: 'movie', genreId: 16 },
  { id: 'documentarios', title: 'Documentários', mediaType: 'movie', genreId: 99 },
  { id: 'brasileiras', title: 'Produções brasileiras', mediaType: 'movie', originCountry: 'BR' },
];

export function HomePage() {
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const pushToast = useUIStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const profileId = activeProfile?.id ?? '';

  const { data: playableKeys = new Set<string>() } = useQuery({
    queryKey: ['playable-keys'],
    queryFn: () => videoSourceService.getPlayableKeySet(),
  });

  const { data: featured = [] } = useQuery({
    queryKey: ['featured-content'],
    queryFn: () => adminService.listFeatured(),
  });

  const { data: trendingData, isLoading: loadingTrending } = useQuery({
    queryKey: ['home', 'trending'],
    queryFn: ({ signal }) => tmdbService.getTrending('all', 1, signal),
  });

  const { data: topMovies } = useQuery({
    queryKey: ['home', 'top-movies'],
    queryFn: ({ signal }) => tmdbService.getTopRated('movie', 1, signal),
  });

  const { data: topSeries } = useQuery({
    queryKey: ['home', 'top-series'],
    queryFn: ({ signal }) => tmdbService.getTopRated('tv', 1, signal),
  });

  const { data: releases } = useQuery({
    queryKey: ['home', 'releases'],
    queryFn: ({ signal }) => tmdbService.getNowPlaying(1, signal),
  });

  const { data: popularMovies } = useQuery({
    queryKey: ['home', 'popular-movies'],
    queryFn: ({ signal }) => tmdbService.getPopular('movie', 1, signal),
  });

  const { data: popularSeries } = useQuery({
    queryKey: ['home', 'popular-series'],
    queryFn: ({ signal }) => tmdbService.getPopular('tv', 1, signal),
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites', profileId],
    queryFn: () => progressService.listFavorites(profileId),
    enabled: Boolean(profileId),
  });

  const { data: progressAll = [] } = useQuery({
    queryKey: ['progress', profileId],
    queryFn: () => progressService.listProgress(profileId),
    enabled: Boolean(profileId),
  });

  const { data: history = [] } = useQuery({
    queryKey: ['history', profileId],
    queryFn: () => progressService.listHistory(profileId),
    enabled: Boolean(profileId),
  });

  const { data: ratings = [] } = useQuery({
    queryKey: ['ratings', profileId],
    queryFn: () => progressService.listRatings(profileId),
    enabled: Boolean(profileId),
  });

  const favoriteKeys = useMemo(
    () => new Set(favorites.map((f) => `${f.mediaType}:${f.tmdbId}`)),
    [favorites]
  );

  const toggleFavoriteMutation = useMutation({
    mutationFn: (item: MediaItem) => progressService.toggleFavorite(profileId, item),
    onSuccess: (added) => {
      void queryClient.invalidateQueries({ queryKey: ['favorites', profileId] });
      pushToast(added ? 'Adicionado à Minha lista.' : 'Removido da Minha lista.', 'success');
    },
  });

  const dismissProgressMutation = useMutation({
    mutationFn: (progressId: string) => progressService.dismissContinueWatching(progressId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['progress', profileId] });
      pushToast('Removido de Continuar assistindo.', 'info');
    },
  });

  const trendingItems = useMemo(
    () => filterForProfile(trendingData?.results ?? [], activeProfile),
    [trendingData, activeProfile]
  );

  const heroItems = useMemo(() => {
    const activeFeatured = featured.filter(
      (f) => f.active && !(trendingData?.source === 'tmdb' && f.id.startsWith('feat-'))
    );
    if (activeFeatured.length > 0) {
      const mapped: MediaItem[] = activeFeatured.map((f) => {
        const match = trendingItems.find((t) => t.id === f.tmdbId && t.mediaType === f.mediaType);
        return (
          match ?? {
            id: f.tmdbId,
            mediaType: f.mediaType,
            title: f.title,
            overview: f.overview,
            backdropPath: f.backdropPath,
            posterPath: f.posterPath,
            releaseDate: f.releaseYear ? `${f.releaseYear}-01-01` : null,
            releaseYear: f.releaseYear,
            voteAverage: 8.5,
            popularity: 95,
            genreIds: [],
            originalLanguage: 'pt',
            certification: 'L',
          }
        );
      });
      const safe = filterForProfile(mapped, activeProfile);
      if (safe.length > 0) return safe;
    }
    return trendingItems.slice(0, 5);
  }, [featured, trendingItems, trendingData?.source, activeProfile]);

  const continueWatching = useMemo(() => {
    return progressAll.filter((p) => !p.completed && !p.dismissed && p.currentSeconds > 1);
  }, [progressAll]);

  const continueItems: MediaItem[] = useMemo(
    () =>
      continueWatching.map((p) => ({
        id: p.tmdbId,
        mediaType: p.mediaType,
        title: p.title,
        overview: '',
        posterPath: p.posterPath,
        backdropPath: p.backdropPath,
        releaseDate: null,
        releaseYear: '',
        voteAverage: 0,
        popularity: 0,
        genreIds: [],
        originalLanguage: 'pt',
        certification: 'L',
      })),
    [continueWatching]
  );

  const progressMap = useMemo(
    () => new Map(continueWatching.map((p) => [`${p.mediaType}:${p.tmdbId}`, p.percentWatched])),
    [continueWatching]
  );

  const progressSubtitleMap = useMemo(
    () =>
      new Map(
        continueWatching.map((p) => [
          `${p.mediaType}:${p.tmdbId}`,
          p.mediaType === 'tv'
            ? `T${p.seasonNumber} E${p.episodeNumber} · ${Math.round(p.percentWatched)}%`
            : `${Math.round(p.percentWatched)}% assistido`,
        ])
      ),
    [continueWatching]
  );

  const favoriteItems: MediaItem[] = useMemo(
    () =>
      favorites.map((f) => ({
        id: f.tmdbId,
        mediaType: f.mediaType,
        title: f.title,
        overview: '',
        posterPath: f.posterPath,
        backdropPath: f.backdropPath,
        releaseDate: null,
        releaseYear: f.releaseYear,
        voteAverage: f.voteAverage,
        popularity: 0,
        genreIds: f.genreIds,
        originalLanguage: 'pt',
        certification: 'L',
      })),
    [favorites]
  );

  const recommendedItems = useMemo(() => {
    const pool = [
      ...(trendingData?.results ?? []),
      ...(popularMovies?.results ?? []),
      ...(popularSeries?.results ?? []),
    ];
    return buildRecommendations({
      candidates: filterForProfile(pool, activeProfile),
      favorites,
      history,
      progress: progressAll,
      ratings,
      limit: 14,
    });
  }, [trendingData, popularMovies, popularSeries, activeProfile, favorites, history, progressAll, ratings]);

  return (
    <div className="w-full pb-12">
      {loadingTrending && heroItems.length === 0 ? (
        <HeroSkeleton />
      ) : (
        <HeroBanner
          items={heroItems}
          favoriteKeys={favoriteKeys}
          playableKeys={playableKeys}
          onToggleFavorite={(item) => toggleFavoriteMutation.mutate(item)}
        />
      )}

      <div className="-mt-6 relative z-20 space-y-1">
        {continueItems.length > 0 && (
          <ContentCarousel
            id="continuar-assistindo"
            title="Continuar assistindo"
            items={continueItems}
            playableKeys={playableKeys}
            progressMap={progressMap}
            subtitleMap={progressSubtitleMap}
            removeLabel="Remover de Continuar assistindo"
            onRemoveItem={(item) => {
              const found = continueWatching.find(
                (p) => p.tmdbId === item.id && p.mediaType === item.mediaType
              );
              if (found) dismissProgressMutation.mutate(found.id);
            }}
          />
        )}

        {favoriteItems.length > 0 && (
          <ContentCarousel
            id="minha-lista"
            title="Minha lista"
            items={favoriteItems}
            playableKeys={playableKeys}
          />
        )}

        <ContentCarousel
          id="em-alta"
          title="Em alta hoje"
          items={trendingItems}
          playableKeys={playableKeys}
        />

        <ContentCarousel
          id="top-10-filmes"
          title="Top 10 filmes"
          items={filterForProfile(topMovies?.results ?? [], activeProfile).slice(0, 10)}
          ranked
          playableKeys={playableKeys}
        />

        <ContentCarousel
          id="top-10-series"
          title="Top 10 séries"
          items={filterForProfile(topSeries?.results ?? [], activeProfile).slice(0, 10)}
          ranked
          playableKeys={playableKeys}
        />

        <LazyCarouselSection>
          {() => (
            <>
              <ContentCarousel
                id="lancamentos"
                title="Lançamentos"
                items={filterForProfile(releases?.results ?? [], activeProfile)}
                playableKeys={playableKeys}
              />
              <ContentCarousel
                id="filmes-populares"
                title="Filmes populares"
                items={filterForProfile(popularMovies?.results ?? [], activeProfile)}
                playableKeys={playableKeys}
              />
              <ContentCarousel
                id="series-populares"
                title="Séries populares"
                items={filterForProfile(popularSeries?.results ?? [], activeProfile)}
                playableKeys={playableKeys}
              />
            </>
          )}
        </LazyCarouselSection>

        {GENRE_ROWS.map((row) => (
          <LazyCarouselSection key={row.id}>
            {(visible) => (
              <GenreCarouselRow
                config={row}
                enabled={visible}
                playableKeys={playableKeys}
              />
            )}
          </LazyCarouselSection>
        ))}

        {recommendedItems.length > 0 && (
          <ContentCarousel
            id="recomendados"
            title="Recomendados para você"
            items={recommendedItems}
            playableKeys={playableKeys}
          />
        )}
      </div>
    </div>
  );
}

function GenreCarouselRow({
  config,
  enabled,
  playableKeys,
}: {
  config: GenreRowConfig;
  enabled: boolean;
  playableKeys: Set<string>;
}) {
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const { data } = useQuery({
    queryKey: ['home-genre', config.id],
    queryFn: ({ signal }) =>
      tmdbService.discover(
        config.mediaType,
        { genreId: config.genreId, originCountry: config.originCountry },
        signal
      ),
    enabled,
  });

  const filtered = filterForProfile(data?.results ?? [], activeProfile);
  if (filtered.length === 0) return null;

  return (
    <ContentCarousel
      id={config.id}
      title={config.title}
      items={filtered}
      playableKeys={playableKeys}
    />
  );
}
