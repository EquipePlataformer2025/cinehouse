import { TMDB_IMAGE_BASE } from '@/config/constants';
import type { MediaType } from '@/types/database';

export function formatRuntime(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return '';
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hours === 0) return `${mins}min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}min`;
}

export function formatTimecode(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00';
  const secs = Math.floor(totalSeconds);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatPtBrDate(dateStr?: string | null): string {
  if (!dateStr) return 'Sem data';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatYear(dateStr?: string | null): string {
  if (!dateStr) return '';
  return dateStr.slice(0, 4);
}

export function formatMediaTypeLabel(type: MediaType): string {
  return type === 'movie' ? 'Filme' : 'Série';
}

export function buildImageUrl(
  path: string | null | undefined,
  size: 'w342' | 'w500' | 'w780' | 'w1280' | 'original' = 'w500'
): string | null {
  if (!path) return null;
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:') ||
    path.startsWith('/media/') ||
    path.startsWith('/icons/') ||
    path.startsWith('/subtitles/')
  ) {
    return path;
  }
  return `${TMDB_IMAGE_BASE}/${size}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function buildPosterPlaceholderSvg(title: string, subtitle?: string): string {
  const safeTitle = title.replace(/[<>&"]/g, '').slice(0, 36);
  const safeSub = (subtitle ?? 'CineHouse').replace(/[<>&"]/g, '').slice(0, 26);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1E0C0E"/>
        <stop offset="50%" stop-color="#121212"/>
        <stop offset="100%" stop-color="#090909"/>
      </linearGradient>
    </defs>
    <rect width="400" height="600" fill="url(#bg)"/>
    <rect x="20" y="20" width="360" height="560" rx="16" fill="none" stroke="#292929" stroke-width="2"/>
    <path d="M160 240L200 205L240 240V292H160V240Z" fill="none" stroke="#E50914" stroke-width="6" stroke-linejoin="round"/>
    <path d="M192 252L218 267L192 282V252Z" fill="#FF2638"/>
    <text x="200" y="360" text-anchor="middle" fill="#FFFFFF" font-family="Inter,system-ui,sans-serif" font-size="24" font-weight="700">${safeTitle}</text>
    <text x="200" y="395" text-anchor="middle" fill="#A3A3A3" font-family="Inter,system-ui,sans-serif" font-size="15">${safeSub}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
