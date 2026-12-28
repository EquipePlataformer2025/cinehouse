import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Star, X } from 'lucide-react';
import type { MediaItem } from '@/types/catalog';
import { buildImageUrl, buildPosterPlaceholderSvg } from '@/utils/format';

interface ContentCardProps {
  item: MediaItem;
  rank?: number;
  progressPercent?: number;
  subtitle?: string;
  playable?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
}

export function ContentCard({
  item,
  rank,
  progressPercent,
  subtitle,
  playable = false,
  onRemove,
  removeLabel = 'Remover',
}: ContentCardProps) {
  const [imgError, setImgError] = useState(false);
  const poster = !imgError
    ? buildImageUrl(item.posterPath, 'w342') ?? buildPosterPlaceholderSvg(item.title, item.releaseYear)
    : buildPosterPlaceholderSvg(item.title, item.releaseYear);

  return (
    <article className={`group relative shrink-0 ${rank ? 'flex items-end pl-6 sm:pl-8' : ''}`}>
      {rank && (
        <span
          className="pointer-events-none select-none font-display text-6xl sm:text-7xl font-extrabold leading-none text-transparent [-webkit-text-stroke:2px_rgba(255,255,255,0.28)] mr-[-14px] mb-1 z-0"
          aria-hidden="true"
        >
          {rank}
        </span>
      )}

      <div className="relative z-10 w-full">
        <Link
          to={`/detalhes/${item.mediaType}/${item.id}`}
          data-tv-focus="true"
          className="block overflow-hidden rounded-xl border border-border/80 bg-card transition-all duration-300 group-hover:scale-[1.03] group-hover:border-white/30 group-hover:shadow-cinema focus-visible:scale-[1.03]"
        >
          <div className="relative aspect-[2/3] w-full overflow-hidden bg-surface">
            <img
              src={poster}
              alt={item.title}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20 opacity-90" />

            <div className="absolute left-2 top-2 flex items-center gap-1.5">
              {playable && (
                <span className="inline-flex items-center gap-1 rounded bg-primary/90 px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
                  <Play className="h-2.5 w-2.5 fill-white" />
                  Disponível
                </span>
              )}
            </div>

            {item.voteAverage > 0 && (
              <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400 backdrop-blur-sm">
                <Star className="h-2.5 w-2.5 fill-amber-400" />
                {item.voteAverage.toFixed(1)}
              </span>
            )}

            <div className="absolute inset-x-0 bottom-0 p-2.5">
              <h3 className="truncate text-xs sm:text-sm font-semibold text-white">{item.title}</h3>
              <p className="truncate text-[11px] text-muted">
                {subtitle ?? `${item.releaseYear || (item.mediaType === 'movie' ? 'Filme' : 'Série')}`}
              </p>
            </div>

            {typeof progressPercent === 'number' && progressPercent > 0 && (
              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${Math.min(100, Math.max(2, progressPercent))}%` }}
                />
              </div>
            )}
          </div>
        </Link>

        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRemove();
            }}
            aria-label={removeLabel}
            title={removeLabel}
            className="absolute right-1.5 top-1.5 z-20 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white opacity-90 hover:bg-primary hover:opacity-100 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </article>
  );
}
