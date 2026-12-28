import type { Genre } from '@/types/catalog';
import type { MaturityRating } from '@/types/database';

export const DEFAULT_TRUSTED_EMBED_DOMAINS = [
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'iframe.mediadelivery.net',
] as const;

export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export const TMDB_GENRES: Genre[] = [
  { id: 28, name: 'Ação' },
  { id: 12, name: 'Aventura' },
  { id: 16, name: 'Animação' },
  { id: 35, name: 'Comédia' },
  { id: 80, name: 'Crime' },
  { id: 99, name: 'Documentário' },
  { id: 18, name: 'Drama' },
  { id: 10751, name: 'Família' },
  { id: 14, name: 'Fantasia' },
  { id: 27, name: 'Terror' },
  { id: 9648, name: 'Mistério' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Ficção científica' },
  { id: 53, name: 'Suspense' },
  { id: 10759, name: 'Ação e Aventura' },
  { id: 10765, name: 'Sci-Fi & Fantasia' },
];

export const GENRE_MAP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

export const MATURITY_ORDER: Record<MaturityRating, number> = {
  L: 0,
  '10': 10,
  '12': 12,
  '14': 14,
  '16': 16,
  '18': 18,
};

export const MATURITY_COLORS: Record<MaturityRating, string> = {
  L: '#16A34A',
  '10': '#2563EB',
  '12': '#CA8A04',
  '14': '#EA580C',
  '16': '#DC2626',
  '18': '#171717',
};

export const KIDS_DISALLOWED_GENRES = new Set<number>([27, 80, 53]); // Terror, Crime, Suspense pesado

export const LANGUAGE_LABELS: Record<string, string> = {
  'pt-BR': 'Português (BR)',
  pt: 'Português',
  en: 'Inglês',
  es: 'Espanhol',
  ja: 'Japonês',
  ko: 'Coreano',
  fr: 'Francês',
};

export const PLAYBACK_TYPE_LABELS: Record<string, string> = {
  mp4: 'MP4 Autorizado',
  hls: 'HLS (.m3u8)',
  embed: 'Embed Confiável',
  external: 'Link Oficial Externo',
  personal: 'Servidor Pessoal',
};
