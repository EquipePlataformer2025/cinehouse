import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MediaItem } from '@/types/catalog';
import { ContentCard } from './ContentCard';

interface ContentCarouselProps {
  id?: string;
  title: string;
  items: MediaItem[];
  ranked?: boolean;
  playableKeys?: Set<string>;
  progressMap?: Map<string, number>;
  subtitleMap?: Map<string, string>;
  onRemoveItem?: (item: MediaItem) => void;
  removeLabel?: string;
}

export function ContentCarousel({
  id,
  title,
  items,
  ranked = false,
  playableKeys,
  progressMap,
  subtitleMap,
  onRemoveItem,
  removeLabel,
}: ContentCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  if (!items || items.length === 0) return null;

  const scrollByDir = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.78, 320), behavior: 'smooth' });
  };

  return (
    <section id={id} className="group/row relative py-4 sm:py-5" aria-label={title}>
      <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
            {title}
          </h2>
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByDir(-1)}
              aria-label={`Rolar ${title} para esquerda`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-white hover:bg-card transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDir(1)}
              aria-label={`Rolar ${title} para direita`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-white hover:bg-card transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          className="no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto pb-2 scroll-smooth snap-x"
        >
          {items.map((item, idx) => {
            const key = `${item.mediaType}:${item.id}`;
            return (
              <div
                key={key}
                className={`snap-start shrink-0 ${
                  ranked ? 'w-[170px] sm:w-[205px] lg:w-[225px]' : 'w-[140px] sm:w-[170px] lg:w-[195px]'
                }`}
              >
                <ContentCard
                  item={item}
                  rank={ranked ? idx + 1 : undefined}
                  playable={playableKeys?.has(key)}
                  progressPercent={progressMap?.get(key)}
                  subtitle={subtitleMap?.get(key)}
                  onRemove={onRemoveItem ? () => onRemoveItem(item) : undefined}
                  removeLabel={removeLabel}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
