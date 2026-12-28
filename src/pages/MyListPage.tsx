import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { ContentCard } from '@/components/catalog/ContentCard';
import { progressService } from '@/services/progressService';
import { videoSourceService } from '@/services/videoSourceService';
import { useProfileStore } from '@/stores/useProfileStore';
import { useUIStore } from '@/stores/useUIStore';
import type { MediaItem } from '@/types/catalog';

export function MyListPage() {
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const pushToast = useUIStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const profileId = activeProfile?.id ?? '';

  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ['favorites', profileId],
    queryFn: () => progressService.listFavorites(profileId),
    enabled: Boolean(profileId),
  });

  const { data: playableKeys = new Set<string>() } = useQuery({
    queryKey: ['playable-keys'],
    queryFn: () => videoSourceService.getPlayableKeySet(),
  });

  const removeMutation = useMutation({
    mutationFn: (item: MediaItem) => progressService.toggleFavorite(profileId, item),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['favorites', profileId] });
      pushToast('Removido da Minha lista.', 'info');
    },
  });

  return (
    <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12 pt-24 pb-16">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">Minha lista</h1>
        <p className="mt-1 text-sm text-muted">
          Títulos salvos exclusivamente no perfil <strong className="text-white">{activeProfile?.name}</strong>.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted">Carregando sua lista...</p>
      ) : favorites.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-12 text-center space-y-4">
          <Bookmark className="mx-auto h-10 w-10 text-muted" />
          <div>
            <h2 className="text-lg font-bold text-white">Sua lista ainda está vazia</h2>
            <p className="mt-1 text-sm text-muted">
              Adicione filmes e séries para encontrá-los rapidamente depois.
            </p>
          </div>
          <Link
            to="/filmes"
            className="inline-flex rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Explorar catálogo
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {favorites.map((fav) => {
            const item: MediaItem = {
              id: fav.tmdbId,
              mediaType: fav.mediaType,
              title: fav.title,
              overview: '',
              posterPath: fav.posterPath,
              backdropPath: fav.backdropPath,
              releaseDate: null,
              releaseYear: fav.releaseYear,
              voteAverage: fav.voteAverage,
              popularity: 0,
              genreIds: fav.genreIds,
              originalLanguage: 'pt',
              certification: 'L',
            };
            return (
              <ContentCard
                key={fav.id}
                item={item}
                playable={playableKeys.has(`${item.mediaType}:${item.id}`)}
                removeLabel="Remover da Minha lista"
                onRemove={() => removeMutation.mutate(item)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
