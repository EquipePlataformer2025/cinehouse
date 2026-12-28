import { X } from 'lucide-react';
import { useUIStore } from '@/stores/useUIStore';

export function TrailerModal() {
  const trailer = useUIStore((s) => s.trailerModal);
  const closeTrailer = useUIStore((s) => s.closeTrailer);

  if (!trailer) return null;

  const safeKey = trailer.videoKey.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeKey) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Trailer: ${trailer.title}`}
      onClick={closeTrailer}
    >
      <div
        className="w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-black shadow-cinema"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="truncate text-sm sm:text-base font-semibold text-white">
            Trailer — {trailer.title}
          </h2>
          <button
            type="button"
            onClick={closeTrailer}
            aria-label="Fechar trailer"
            className="rounded-lg p-1.5 text-muted hover:bg-card hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="aspect-video w-full bg-black">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${safeKey}?autoplay=1&rel=0`}
            title={`Trailer oficial de ${trailer.title}`}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          />
        </div>
      </div>
    </div>
  );
}
