import { useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { TMDB_GENRES } from '@/config/constants';
import { ContentCard } from '@/components/catalog/ContentCard';
import { SkeletonBox } from '@/components/ui/Skeleton';
import { filterForProfile, tmdbService } from '@/services/tmdbService';
import { videoSourceService } from '@/services/videoSourceService';
import { useProfileStore } from '@/stores/useProfileStore';
import type { MediaType } from '@/types/database';

export function CatalogPage({ mediaType }: { mediaType: MediaType }) {
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const [genreId, setGenreId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState('popularity.desc');
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data: playableKeys = new Set<string>() } = useQuery({
    queryKey: ['playable-keys'],
    queryFn: () => videoSourceService.getPlayableKeySet(),
  });

  const query = useInfiniteQuery({
    queryKey: ['catalog', mediaType, genreId, sortBy],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      tmdbService.discover(
        mediaType,
        { genreId: genreId ?? undefined, sortBy, page: pageParam },
        signal
      ),
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
  });

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !query.hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !query.isFetchingNextPage) {
          void query.fetchNextPage();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [query]);

  const items = useMemo(() => {
    const flat = query.data?.pages.flatMap((p) => p.results) ?? [];
    const unique = new Map(flat.map((i) => [`${i.mediaType}:${i.id}`, i]));
    return filterForProfile(Array.from(unique.values()), activeProfile);
  }, [query.data, activeProfile]);

  return (
    <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12 pt-24 pb-16">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            {mediaType === 'movie' ? 'Filmes' : 'Séries'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Explore todo o catálogo disponível para o perfil {activeProfile?.name}.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <select
            value={genreId ?? ''}
            onChange={(e) => setGenreId(e.target.value ? Number(e.target.value) : null)}
            aria-label="Filtrar por gênero"
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-white focus:border-primary focus:outline-none"
          >
            <option value="">Todos os gêneros</option>
            {TMDB_GENRES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Ordenar por"
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-white focus:border-primary focus:outline-none"
          >
            <option value="popularity.desc">Mais populares</option>
            <option value="vote_average.desc">Melhor avaliados</option>
            <option value="primary_release_date.desc">Mais recentes</option>
          </select>
        </div>
      </div>

      {query.isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <SkeletonBox key={i} className="aspect-[2/3] w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center">
          <p className="text-base font-semibold text-white">Nenhum título encontrado</p>
          <p className="mt-1 text-sm text-muted">Tente selecionar outro gênero ou limpar os filtros.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.map((item) => (
            <ContentCard
              key={`${item.mediaType}:${item.id}`}
              item={item}
              playable={playableKeys.has(`${item.mediaType}:${item.id}`)}
            />
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="mt-8 flex justify-center">
        {query.hasNextPage && (
          <button
            type="button"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
            className="rounded-xl border border-border bg-surface px-6 py-2.5 text-sm font-semibold text-white hover:bg-card disabled:opacity-50"
          >
            {query.isFetchingNextPage ? 'Carregando mais...' : 'Carregar mais títulos'}
          </button>
        )}
      </div>
    </div>
  );
}
