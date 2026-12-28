import { MATURITY_COLORS } from '@/config/constants';
import type { MaturityRating } from '@/types/database';

export function MaturityBadge({ rating }: { rating: MaturityRating }) {
  const bg = MATURITY_COLORS[rating] ?? '#292929';
  return (
    <span
      className="inline-flex h-5 min-w-[22px] items-center justify-center rounded px-1.5 text-[11px] font-bold leading-none text-white border border-white/20"
      style={{ backgroundColor: bg }}
      title={`Classificação indicativa: ${rating === 'L' ? 'Livre' : `${rating} anos`}`}
    >
      {rating}
    </span>
  );
}
