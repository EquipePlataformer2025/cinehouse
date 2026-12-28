import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Pause,
  Play,
  Plus,
  Star,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { GENRE_MAP } from '@/config/constants';
import { MaturityBadge } from '@/components/ui/MaturityBadge';
import type { MediaItem } from '@/types/catalog';
import { buildImageUrl, formatRuntime } from '@/utils/format';

interface HeroBannerProps {
  items: MediaItem[];
  favoriteKeys: Set<string>;
  playableKeys: Set<string>;
  onToggleFavorite: (item: MediaItem) => void;
}

export function HeroBanner({
  items,
  favoriteKeys,
  playableKeys,
  onToggleFavorite,
}: HeroBannerProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeItems = items.slice(0, 6);
  const current = safeItems[index % Math.max(1, safeItems.length)];

  useEffect(() => {
    if (paused || safeItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % safeItems.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [paused, safeItems.length]);

  if (!current) return null;

  const key = `${current.mediaType}:${current.id}`;
  const isFavorite = favoriteKeys.has(key);
  const isPlayable = playableKeys.has(key);
  const backdropUrl = buildImageUrl(current.backdropPath ?? current.posterPath, 'original');
  const genres = current.genreIds
    .map((gid) => GENRE_MAP.get(gid))
    .filter(Boolean)
    .slice(0, 3);

  const handlePrev = () => {
    setIndex((prev) => (prev - 1 + safeItems.length) % safeItems.length);
  };
  const handleNext = () => {
    setIndex((prev) => (prev + 1) % safeItems.length);
  };

  return (
    <section
      className="relative h-[72vh] min-h-[470px] max-h-[820px] w-full overflow-hidden bg-surface"
      aria-label="Destaques"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          initial={{ opacity: 0.2, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0.1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="absolute inset-0"
        >
          {backdropUrl && (
            <img
              src={backdropUrl}
              alt={current.title}
              className="h-full w-full object-cover object-center"
              loading="eager"
            />
          )}
          <div className="absolute inset-0 bg-hero-left" />
          <div className="absolute inset-0 bg-hero-bottom" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 mx-auto flex h-full max-w-[1920px] flex-col justify-end px-4 sm:px-6 lg:px-12 pb-14 sm:pb-16 lg:pb-20">
        <div className="max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-muted">
            <span className="rounded-md bg-primary/90 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              {current.mediaType === 'movie' ? 'Filme' : 'Série'}
            </span>
            {current.releaseYear && <span className="text-white/90 font-medium">{current.releaseYear}</span>}
            <MaturityBadge rating={current.certification} />
            {current.runtime ? (
              <span>{formatRuntime(current.runtime)}</span>
            ) : current.numberOfSeasons ? (
              <span>
                {current.numberOfSeasons} {current.numberOfSeasons === 1 ? 'temporada' : 'temporadas'}
              </span>
            ) : null}
            {current.voteAverage > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                <Star className="h-3.5 w-3.5 fill-amber-400" />
                {current.voteAverage.toFixed(1)}
              </span>
            )}
          </div>

          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white drop-shadow-lg">
            {current.title}
          </h1>

          {genres.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/85">
              {genres.map((g, i) => (
                <span key={g} className="inline-flex items-center gap-2">
                  {i > 0 && <span className="h-1 w-1 rounded-full bg-primary" />}
                  {g}
                </span>
              ))}
            </div>
          )}

          <p className="line-clamp-3 max-w-xl text-sm sm:text-base text-white/85 leading-relaxed">
            {current.overview}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {isPlayable ? (
              <Link
                to={`/assistir/${current.mediaType}/${current.id}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-glow hover:bg-primary-hover transition-all"
              >
                <Play className="h-4 w-4 fill-white" />
                Assistir
              </Link>
            ) : (
              <Link
                to={`/detalhes/${current.mediaType}/${current.id}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 border border-white/25 px-6 py-3 text-sm font-bold text-white hover:bg-white/25 transition-all"
              >
                <Info className="h-4 w-4" />
                Ver disponibilidade
              </Link>
            )}

            <Link
              to={`/detalhes/${current.mediaType}/${current.id}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-surface/80 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm hover:bg-card transition-colors"
            >
              <Info className="h-4 w-4" />
              Mais informações
            </Link>

            <button
              type="button"
              onClick={() => onToggleFavorite(current)}
              aria-pressed={isFavorite}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold backdrop-blur-sm transition-colors ${
                isFavorite
                  ? 'border-primary/60 bg-primary/15 text-white'
                  : 'border-white/20 bg-surface/70 text-white hover:bg-card'
              }`}
            >
              {isFavorite ? <Check className="h-4 w-4 text-primary" /> : <Plus className="h-4 w-4" />}
              {isFavorite ? 'Na minha lista' : 'Minha lista'}
            </button>
          </div>
        </div>

        {/* Controles do carrossel de destaque */}
        {safeItems.length > 1 && (
          <div className="mt-6 flex items-center justify-between gap-4 sm:justify-start">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Selecionar destaque">
              {safeItems.map((item, i) => (
                <button
                  key={`${item.mediaType}:${item.id}`}
                  type="button"
                  onClick={() => setIndex(i)}
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Destaque ${i + 1}: ${item.title}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === index ? 'w-8 bg-primary' : 'w-2.5 bg-white/35 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:bg-black/75 transition-colors"
                aria-label="Destaque anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:bg-black/75 transition-colors"
                aria-label={paused ? 'Retomar rotação automática' : 'Pausar rotação automática'}
                title={paused ? 'Retomar rotação' : 'Pausar rotação'}
              >
                {paused ? <Play className="h-3.5 w-3.5 fill-white" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:bg-black/75 transition-colors"
                aria-label="Próximo destaque"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
