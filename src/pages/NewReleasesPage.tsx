import { useQuery } from '@tanstack/react-query';
import { ContentCard } from '@/components/catalog/ContentCard';
import { SkeletonBox } from '@/components/ui/Skeleton';
import { filterForProfile, tmdbService } from '@/services/tmdbService';
import { videoSourceService } from '@/services/videoSourceService';
import { useProfileStore } from '@/stores/useProfileStore';

export function NewReleasesPage() {
  const activeProfile = useProfileStore((s) => s.activeProfile);

  const { data: playableKeys = new Set<string>() } = useQuery({
    queryKey: ['playable-keys'],
    queryFn: () => videoSourceService.getPlayableKeySet(),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['novidades'],
    queryFn: ({ signal }) => tmdbService.getNowPlaying(1, signal),
  });

  const items = filterForProfile(data?.results ?? [], activeProfile);

  return (
    <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12 pt-24 pb-16">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">Novidades</h1>
        <p className="mt-1 text-sm text-muted">Lançamentos recentes e destaques recém-chegados ao catálogo.</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <SkeletonBox key={i} className="aspect-[2/3] w-full" />
          ))}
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
    </div>
  );
}
