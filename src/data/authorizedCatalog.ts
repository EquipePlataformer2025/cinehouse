import type { Episode, MediaDetails, MediaItem, PersonSearchResult, SeasonSummary } from '@/types/catalog';
import type { VideoSourceRecord } from '@/types/player';

function makeCinemaArt(
  title: string,
  subtitle: string,
  colorA: string,
  colorB: string,
  accent: string,
  wide = false
): string {
  const w = wide ? 1280 : 500;
  const h = wide ? 720 : 750;
  const safeTitle = title.replace(/[<>&"]/g, '').slice(0, 32);
  const safeSub = subtitle.replace(/[<>&"]/g, '').slice(0, 44);
  const titleSize = wide ? 64 : 38;
  const subSize = wide ? 24 : 18;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${colorA}"/>
        <stop offset="55%" stop-color="${colorB}"/>
        <stop offset="100%" stop-color="#090909"/>
      </linearGradient>
      <radialGradient id="rg" cx="${wide ? '72%' : '50%'}" cy="${wide ? '36%' : '32%'}" r="58%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="#090909" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#090909" stop-opacity="0.08"/>
        <stop offset="65%" stop-color="#090909" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="#090909" stop-opacity="0.96"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g1)"/>
    <rect width="${w}" height="${h}" fill="url(#rg)"/>
    <circle cx="${wide ? 960 : 250}" cy="${wide ? 260 : 230}" r="${wide ? 210 : 120}" fill="${accent}" fill-opacity="0.16"/>
    <circle cx="${wide ? 1010 : 275}" cy="${wide ? 290 : 250}" r="${wide ? 120 : 68}" fill="none" stroke="${accent}" stroke-opacity="0.32" stroke-width="2"/>
    <path d="M0 ${wide ? 540 : 500} Q${w * 0.35} ${wide ? 420 : 410} ${w * 0.7} ${wide ? 510 : 490} T${w} ${wide ? 460 : 470} L${w} ${h} L0 ${h} Z" fill="#090909" fill-opacity="0.55"/>
    <rect width="${w}" height="${h}" fill="url(#fade)"/>
    ${
      wide
        ? ''
        : `<text x="${w / 2}" y="${h - 115}" text-anchor="middle" fill="#FFFFFF" font-family="Plus Jakarta Sans,Inter,system-ui,sans-serif" font-size="${titleSize}" font-weight="800">${safeTitle}</text>
           <text x="${w / 2}" y="${h - 74}" text-anchor="middle" fill="#A3A3A3" font-family="Inter,system-ui,sans-serif" font-size="${subSize}" font-weight="500">${safeSub}</text>
           <rect x="${w / 2 - 26}" y="${h - 48}" width="52" height="4" rx="2" fill="#E50914"/>`
    }
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const DEMO_SUBTITLES = [
  { lang: 'pt-BR', label: 'Português (BR)', url: '/subtitles/demo-pt-BR.vtt', isDefault: true },
  { lang: 'en', label: 'English', url: '/subtitles/demo-en.vtt' },
];

export interface AuthorizedSeedEntry {
  details: MediaDetails;
  sources?: Omit<VideoSourceRecord, 'id' | 'createdAt' | 'updatedAt'>[];
}

const buildLabEpisodes = (): SeasonSummary[] => {
  const s1: Episode[] = [
    {
      id: 901101,
      seasonNumber: 1,
      episodeNumber: 1,
      name: 'Primeiro Frame',
      overview: 'A equipe de animação aberta planeja a primeira sequência cinematográfica com iluminação dinâmica.',
      stillPath: makeCinemaArt('EP 01', 'Primeiro Frame', '#271214', '#121212', '#E50914', true),
      airDate: '2024-03-10',
      runtime: 12,
    },
    {
      id: 901102,
      seasonNumber: 1,
      episodeNumber: 2,
      name: 'Som e Atmosfera',
      overview: 'Composição sonora original e testes de streaming adaptativo HLS com múltiplas legendas.',
      stillPath: makeCinemaArt('EP 02', 'Som e Atmosfera', '#102032', '#121212', '#3B82F6', true),
      airDate: '2024-03-17',
      runtime: 14,
    },
    {
      id: 901103,
      seasonNumber: 1,
      episodeNumber: 3,
      name: 'Corte Final',
      overview: 'Os últimos ajustes de cor e sincronização de progresso entre dispositivos.',
      stillPath: makeCinemaArt('EP 03', 'Corte Final', '#19261E', '#121212', '#10B981', true),
      airDate: '2024-03-24',
      runtime: 11,
    },
  ];
  const s2: Episode[] = [
    {
      id: 901201,
      seasonNumber: 2,
      episodeNumber: 1,
      name: 'Arquivos do Amanhã',
      overview: 'Nova temporada explorando preservação digital e cinema independente em código aberto.',
      stillPath: makeCinemaArt('T2 EP 01', 'Arquivos do Amanhã', '#2A1830', '#121212', '#A855F7', true),
      airDate: '2025-02-05',
      runtime: 15,
    },
    {
      id: 901202,
      seasonNumber: 2,
      episodeNumber: 2,
      name: 'Luz Natural',
      overview: 'Bastidores de fotografia com baixo orçamento e qualidade de tela grande.',
      stillPath: makeCinemaArt('T2 EP 02', 'Luz Natural', '#2B1F11', '#121212', '#F59E0B', true),
      airDate: '2025-02-12',
      runtime: 13,
    },
  ];

  return [
    {
      id: 90101,
      seasonNumber: 1,
      name: 'Temporada 1',
      overview: 'Bastidores do cinema aberto e streaming moderno.',
      episodeCount: s1.length,
      posterPath: makeCinemaArt('T1', 'Temporada 1', '#271214', '#121212', '#E50914'),
      airDate: '2024-03-10',
      episodes: s1,
    },
    {
      id: 90102,
      seasonNumber: 2,
      name: 'Temporada 2',
      overview: 'Novos episódios sobre tecnologia audiovisual.',
      episodeCount: s2.length,
      posterPath: makeCinemaArt('T2', 'Temporada 2', '#2A1830', '#121212', '#A855F7'),
      airDate: '2025-02-05',
      episodes: s2,
    },
  ];
};

const SEED_ENTRIES: AuthorizedSeedEntry[] = [
  {
    details: {
      id: 10378,
      mediaType: 'movie',
      title: 'Big Buck Bunny',
      originalTitle: 'Big Buck Bunny',
      overview: 'Em uma floresta tranquila, um coelho gigante de bom coração decide dar uma lição divertida em três roedores travessos. Obra aberta em Creative Commons da Blender Foundation.',
      tagline: 'Um clássico aberto da animação 3D.',
      posterPath: makeCinemaArt('Big Buck Bunny', 'Animação · CC 3.0', '#1B3A26', '#101A14', '#22C55E'),
      backdropPath: makeCinemaArt('Big Buck Bunny', 'Blender Open Movie', '#1B3A26', '#0D1410', '#22C55E', true),
      releaseDate: '2008-05-30',
      releaseYear: '2008',
      voteAverage: 8.4,
      popularity: 98.5,
      genreIds: [16, 35, 10751],
      genres: [
        { id: 16, name: 'Animação' },
        { id: 35, name: 'Comédia' },
        { id: 10751, name: 'Família' },
      ],
      originalLanguage: 'en',
      certification: 'L',
      runtime: 10,
      cast: [
        { id: 501, name: 'Sacha Goedegebure', character: 'Direção e Conceito', profilePath: null },
        { id: 502, name: 'Jan Morgenstern', character: 'Trilha Original', profilePath: null },
      ],
      directors: ['Sacha Goedegebure'],
      trailers: [
        { id: 't-bbb', key: 'YE7VzlLtp-4', name: 'Trailer Oficial — Big Buck Bunny', site: 'YouTube', type: 'Trailer', official: true },
      ],
      recommendations: [],
      similar: [],
      licenseNote: 'Licença Creative Commons Attribution 3.0 — Blender Foundation.',
      isCatalogHighlight: true,
    },
    sources: [
      {
        tmdbId: 10378,
        mediaType: 'movie',
        seasonNumber: null,
        episodeNumber: null,
        title: 'Big Buck Bunny',
        url: '/media/cinehouse-demo.mp4',
        playbackType: 'mp4',
        language: 'pt-BR',
        quality: '720p',
        serverName: 'Servidor Local Autorizado',
        subtitles: DEMO_SUBTITLES,
        status: 'active',
        priority: 1,
        licenseNote: 'Cópia local autorizada para teste offline e demonstração.',
      },
      {
        tmdbId: 10378,
        mediaType: 'movie',
        seasonNumber: null,
        episodeNumber: null,
        title: 'Big Buck Bunny (HLS)',
        url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
        playbackType: 'hls',
        language: 'en',
        quality: '1080p',
        serverName: 'Stream HLS Adaptativo',
        subtitles: DEMO_SUBTITLES,
        status: 'active',
        priority: 2,
        licenseNote: 'Stream público HLS de teste (Creative Commons).',
      },
    ],
  },
  {
    details: {
      id: 45745,
      mediaType: 'movie',
      title: 'Sintel',
      originalTitle: 'Sintel',
      overview: 'Uma jovem solitária cruza continentes gelados em busca de um pequeno dragão perdido. Uma jornada épica de coragem e amizade produzida em código aberto.',
      tagline: 'Uma jornada de coragem além do horizonte.',
      posterPath: makeCinemaArt('Sintel', 'Aventura · Fantasia', '#3B1912', '#171010', '#F97316'),
      backdropPath: makeCinemaArt('Sintel', 'Blender Open Movie', '#3B1912', '#120C0C', '#F97316', true),
      releaseDate: '2010-09-30',
      releaseYear: '2010',
      voteAverage: 8.7,
      popularity: 95.2,
      genreIds: [16, 12, 14, 28],
      genres: [
        { id: 16, name: 'Animação' },
        { id: 12, name: 'Aventura' },
        { id: 14, name: 'Fantasia' },
        { id: 28, name: 'Ação' },
      ],
      originalLanguage: 'en',
      certification: '10',
      runtime: 15,
      cast: [
        { id: 503, name: 'Halina Reijn', character: 'Sintel (voz)', profilePath: null },
        { id: 504, name: 'Thom Hoffman', character: 'Xamã (voz)', profilePath: null },
      ],
      directors: ['Colin Levy'],
      trailers: [
        { id: 't-sintel', key: 'eRsGyueVLvQ', name: 'Trailer Oficial — Sintel', site: 'YouTube', type: 'Trailer', official: true },
      ],
      recommendations: [],
      similar: [],
      licenseNote: 'Licença Creative Commons Attribution 3.0 — Blender Foundation.',
      isCatalogHighlight: true,
    },
    sources: [
      {
        tmdbId: 45745,
        mediaType: 'movie',
        seasonNumber: null,
        episodeNumber: null,
        title: 'Sintel',
        url: '/media/cinehouse-demo.mp4',
        playbackType: 'mp4',
        language: 'pt-BR',
        quality: '720p',
        serverName: 'Servidor Local Autorizado',
        subtitles: DEMO_SUBTITLES,
        status: 'active',
        priority: 1,
        licenseNote: 'Demonstração local autorizada.',
      },
      {
        tmdbId: 45745,
        mediaType: 'movie',
        seasonNumber: null,
        episodeNumber: null,
        title: 'Sintel (Espelho CDN CC0)',
        url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
        playbackType: 'mp4',
        language: 'en',
        quality: '720p',
        serverName: 'MDN CC0 Mirror',
        subtitles: DEMO_SUBTITLES,
        status: 'active',
        priority: 2,
        licenseNote: 'Domínio público CC0.',
      },
    ],
  },
  {
    details: {
      id: 130925,
      mediaType: 'movie',
      title: 'Tears of Steel',
      originalTitle: 'Tears of Steel',
      overview: 'Em uma Amsterdã futurista, cientistas e guerreiros tentam reescrever um momento decisivo do passado para salvar a humanidade de máquinas autônomas.',
      tagline: 'O futuro depende de uma única lembrança.',
      posterPath: makeCinemaArt('Tears of Steel', 'Ficção científica · Ação', '#0F223A', '#0F131A', '#38BDF8'),
      backdropPath: makeCinemaArt('Tears of Steel', 'Sci-Fi Open Movie', '#0F223A', '#0A0D12', '#38BDF8', true),
      releaseDate: '2012-09-26',
      releaseYear: '2012',
      voteAverage: 8.1,
      popularity: 91.4,
      genreIds: [878, 28, 53],
      genres: [
        { id: 878, name: 'Ficção científica' },
        { id: 28, name: 'Ação' },
        { id: 53, name: 'Suspense' },
      ],
      originalLanguage: 'en',
      certification: '14',
      runtime: 12,
      cast: [
        { id: 505, name: 'Derek de Lint', character: 'Thom', profilePath: null },
        { id: 506, name: 'Denise Rebergen', character: 'Celia', profilePath: null },
      ],
      directors: ['Ian Hubert'],
      trailers: [
        { id: 't-tos', key: 'R6MlUcmOul8', name: 'Tears of Steel — Oficial', site: 'YouTube', type: 'Trailer', official: true },
      ],
      recommendations: [],
      similar: [],
      licenseNote: 'Licença Creative Commons Attribution 3.0 — Blender Foundation.',
      isCatalogHighlight: true,
    },
    sources: [
      {
        tmdbId: 130925,
        mediaType: 'movie',
        seasonNumber: null,
        episodeNumber: null,
        title: 'Tears of Steel',
        url: '/media/cinehouse-demo.mp4',
        playbackType: 'mp4',
        language: 'pt-BR',
        quality: '1080p',
        serverName: 'Servidor Local Autorizado',
        subtitles: DEMO_SUBTITLES,
        status: 'active',
        priority: 1,
        licenseNote: 'Demonstração local autorizada.',
      },
    ],
  },
  {
    details: {
      id: 901001,
      mediaType: 'tv',
      title: 'Laboratório Aberto',
      originalTitle: 'Laboratório Aberto',
      overview: 'Série documental original de demonstração sobre cinema independente, efeitos visuais, áudio espacial e tecnologia de streaming aberta.',
      tagline: 'Por trás de cada frame inesquecível.',
      posterPath: makeCinemaArt('Laboratório Aberto', 'Série · 2 Temporadas', '#300A0D', '#141414', '#E50914'),
      backdropPath: makeCinemaArt('Laboratório Aberto', 'Série Original Demo', '#300A0D', '#0C0C0C', '#E50914', true),
      releaseDate: '2025-02-12',
      releaseYear: '2025',
      voteAverage: 8.9,
      popularity: 96.0,
      genreIds: [99, 878],
      genres: [
        { id: 99, name: 'Documentário' },
        { id: 878, name: 'Ficção científica' },
      ],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: 'L',
      numberOfSeasons: 2,
      seasons: buildLabEpisodes(),
      cast: [
        { id: 601, name: 'Mariana Souza', character: 'Apresentadora', profilePath: null },
        { id: 602, name: 'Lucas Ferreira', character: 'Engenharia de Imagem', profilePath: null },
      ],
      directors: ['Clara Mendes'],
      trailers: [],
      recommendations: [],
      similar: [],
      isCatalogHighlight: true,
    },
    sources: [
      { tmdbId: 901001, mediaType: 'tv', seasonNumber: 1, episodeNumber: 1, title: 'T1E1 — Primeiro Frame', url: '/media/cinehouse-demo.mp4', playbackType: 'mp4', language: 'pt-BR', quality: '1080p', serverName: 'Servidor Local Autorizado', subtitles: DEMO_SUBTITLES, status: 'active', priority: 1, licenseNote: 'Conteúdo aberto de teste.' },
      { tmdbId: 901001, mediaType: 'tv', seasonNumber: 1, episodeNumber: 2, title: 'T1E2 — Som e Atmosfera', url: '/media/cinehouse-demo.mp4', playbackType: 'mp4', language: 'pt-BR', quality: '1080p', serverName: 'Servidor Local Autorizado', subtitles: DEMO_SUBTITLES, status: 'active', priority: 1, licenseNote: 'Conteúdo aberto de teste.' },
      { tmdbId: 901001, mediaType: 'tv', seasonNumber: 1, episodeNumber: 3, title: 'T1E3 — Corte Final', url: '/media/cinehouse-demo.mp4', playbackType: 'mp4', language: 'pt-BR', quality: '1080p', serverName: 'Servidor Local Autorizado', subtitles: DEMO_SUBTITLES, status: 'active', priority: 1, licenseNote: 'Conteúdo aberto de teste.' },
      { tmdbId: 901001, mediaType: 'tv', seasonNumber: 2, episodeNumber: 1, title: 'T2E1 — Arquivos do Amanhã', url: '/media/cinehouse-demo.mp4', playbackType: 'mp4', language: 'pt-BR', quality: '1080p', serverName: 'Servidor Local Autorizado', subtitles: DEMO_SUBTITLES, status: 'active', priority: 1, licenseNote: 'Conteúdo aberto de teste.' },
    ],
  },
  // Mais obras do catálogo de contingência cobrindo todos os gêneros (algumas intencionalmente sem fonte para demonstrar o estado honesto "Indisponível")
  {
    details: {
      id: 900102,
      mediaType: 'movie',
      title: 'Caminhos do Sertão',
      overview: 'Um drama poético sobre memória, música regional e reencontros familiares no interior do Brasil.',
      posterPath: makeCinemaArt('Caminhos do Sertão', 'Brasil · Drama', '#3E2510', '#14110E', '#F59E0B'),
      backdropPath: makeCinemaArt('Caminhos do Sertão', 'Cinema Brasileiro', '#3E2510', '#110E0B', '#F59E0B', true),
      releaseDate: '2025-05-18',
      releaseYear: '2025',
      voteAverage: 8.6,
      popularity: 88.2,
      genreIds: [18, 10749],
      genres: [{ id: 18, name: 'Drama' }, { id: 10749, name: 'Romance' }],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: '12',
      runtime: 108,
      cast: [
        { id: 601, name: 'Mariana Souza', character: 'Helena', profilePath: null },
        { id: 603, name: 'Rafael Andrade', character: 'Antônio', profilePath: null },
      ],
      directors: ['Beatriz Almeida'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900103,
      mediaType: 'movie',
      title: 'Noite na Casa de Vidro',
      overview: 'Durante uma tempestade na serra, uma família descobre gravações antigas que revelam segredos da própria casa.',
      posterPath: makeCinemaArt('Casa de Vidro', 'Terror · Suspense', '#1B1126', '#0D0B12', '#DC2626'),
      backdropPath: makeCinemaArt('Casa de Vidro', 'Terror Psicológico', '#1B1126', '#090909', '#DC2626', true),
      releaseDate: '2025-10-12',
      releaseYear: '2025',
      voteAverage: 7.9,
      popularity: 84.7,
      genreIds: [27, 53, 9648],
      genres: [{ id: 27, name: 'Terror' }, { id: 53, name: 'Suspense' }, { id: 9648, name: 'Mistério' }],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: '18',
      runtime: 99,
      cast: [{ id: 604, name: 'Gabriel Costa', character: 'Henrique', profilePath: null }],
      directors: ['Tiago Ribeiro'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900104,
      mediaType: 'movie',
      title: 'Domingo em Família',
      overview: 'Um almoço simples de domingo vira uma sequência hilária de mal-entendidos quando três gerações tentam preparar uma receita secreta.',
      posterPath: makeCinemaArt('Domingo em Família', 'Comédia · Brasil', '#3A2A0A', '#15120C', '#FACC15'),
      backdropPath: makeCinemaArt('Domingo em Família', 'Comédia Brasileira', '#3A2A0A', '#100E0A', '#FACC15', true),
      releaseDate: '2024-11-22',
      releaseYear: '2024',
      voteAverage: 7.8,
      popularity: 82.0,
      genreIds: [35, 10751],
      genres: [{ id: 35, name: 'Comédia' }, { id: 10751, name: 'Família' }],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: 'L',
      runtime: 94,
      cast: [{ id: 603, name: 'Rafael Andrade', character: 'Marcos', profilePath: null }],
      directors: ['Camila Duarte'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900105,
      mediaType: 'movie',
      title: 'Horizonte Submerso',
      overview: 'Uma expedição documental acompanha biólogos marinhos em busca dos recifes mais profundos e preservados do Atlântico Sul.',
      posterPath: makeCinemaArt('Horizonte Submerso', 'Documentário', '#082E38', '#091418', '#06B6D4'),
      backdropPath: makeCinemaArt('Horizonte Submerso', 'Documentário', '#082E38', '#070F12', '#06B6D4', true),
      releaseDate: '2026-01-20',
      releaseYear: '2026',
      voteAverage: 8.5,
      popularity: 79.5,
      genreIds: [99, 12],
      genres: [{ id: 99, name: 'Documentário' }, { id: 12, name: 'Aventura' }],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: 'L',
      runtime: 86,
      cast: [{ id: 602, name: 'Lucas Ferreira', character: 'Narração', profilePath: null }],
      directors: ['Helena Barros'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900106,
      mediaType: 'movie',
      title: 'Protocolo Silêncio',
      overview: 'Um analista de segurança intercepta uma transmissão cifrada que ameaça desligar toda a rede elétrica de uma metrópole.',
      posterPath: makeCinemaArt('Protocolo Silêncio', 'Suspense · Ação', '#2D0F13', '#101012', '#EF4444'),
      backdropPath: makeCinemaArt('Protocolo Silêncio', 'Ação e Suspense', '#2D0F13', '#0A0A0B', '#EF4444', true),
      releaseDate: '2026-03-04',
      releaseYear: '2026',
      voteAverage: 8.2,
      popularity: 92.8,
      genreIds: [28, 53],
      genres: [{ id: 28, name: 'Ação' }, { id: 53, name: 'Suspense' }],
      originalLanguage: 'en',
      certification: '16',
      runtime: 124,
      cast: [{ id: 604, name: 'Gabriel Costa', character: 'Davi', profilePath: null }],
      directors: ['Renato Silveira'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900107,
      mediaType: 'movie',
      title: 'Cartas de Outono',
      overview: 'Dois vizinhos que só se comunicam por cartas deixadas na portaria descobrem que compartilham o mesmo sonho antigo.',
      posterPath: makeCinemaArt('Cartas de Outono', 'Romance · Drama', '#3B1525', '#140F12', '#F43F5E'),
      backdropPath: makeCinemaArt('Cartas de Outono', 'Romance', '#3B1525', '#0E0A0C', '#F43F5E', true),
      releaseDate: '2025-06-12',
      releaseYear: '2025',
      voteAverage: 8.0,
      popularity: 76.4,
      genreIds: [10749, 18],
      genres: [{ id: 10749, name: 'Romance' }, { id: 18, name: 'Drama' }],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: '12',
      runtime: 101,
      cast: [{ id: 601, name: 'Mariana Souza', character: 'Clara', profilePath: null }],
      directors: ['Sofia Martins'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900108,
      mediaType: 'tv',
      title: 'Crônicas do Espaço',
      overview: 'Exploradores constroem a primeira estação familiar na órbita de Saturno enquanto lidam com desafios técnicos e saudades de casa.',
      posterPath: makeCinemaArt('Crônicas do Espaço', 'Série · Sci-Fi', '#111938', '#0A0D18', '#60A5FA'),
      backdropPath: makeCinemaArt('Crônicas do Espaço', 'Ficção Científica', '#111938', '#080A12', '#60A5FA', true),
      releaseDate: '2025-08-15',
      releaseYear: '2025',
      voteAverage: 8.8,
      popularity: 94.1,
      genreIds: [878, 12, 18],
      genres: [{ id: 878, name: 'Ficção científica' }, { id: 12, name: 'Aventura' }, { id: 18, name: 'Drama' }],
      originalLanguage: 'en',
      certification: '12',
      numberOfSeasons: 1,
      seasons: [
        {
          id: 90201,
          seasonNumber: 1,
          name: 'Temporada 1',
          overview: 'A partida rumo a Saturno.',
          episodeCount: 2,
          posterPath: makeCinemaArt('T1', 'Crônicas do Espaço', '#111938', '#0A0D18', '#60A5FA'),
          airDate: '2025-08-15',
          episodes: [
            { id: 902101, seasonNumber: 1, episodeNumber: 1, name: 'Órbita Zero', overview: 'A tripulação acorda após seis meses de viagem silenciosa.', stillPath: makeCinemaArt('EP 01', 'Órbita Zero', '#111938', '#0A0D18', '#60A5FA', true), airDate: '2025-08-15', runtime: 48 },
            { id: 902102, seasonNumber: 1, episodeNumber: 2, name: 'Anéis de Gelo', overview: 'Um sinal de rádio inesperado altera o plano de pouso.', stillPath: makeCinemaArt('EP 02', 'Anéis de Gelo', '#111938', '#0A0D18', '#60A5FA', true), airDate: '2025-08-22', runtime: 46 },
          ],
        },
      ],
      cast: [{ id: 602, name: 'Lucas Ferreira', character: 'Comandante André', profilePath: null }],
      directors: ['André Tavares'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900109,
      mediaType: 'tv',
      title: 'A Vila dos Pequenos Inventores',
      overview: 'Série animada para crianças sobre amigos curiosos que usam ciência e criatividade para resolver problemas do bairro.',
      posterPath: makeCinemaArt('Pequenos Inventores', 'Animação · Infantil', '#1D3320', '#0F1811', '#4ADE80'),
      backdropPath: makeCinemaArt('Pequenos Inventores', 'Série Infantil', '#1D3320', '#0B120C', '#4ADE80', true),
      releaseDate: '2026-02-01',
      releaseYear: '2026',
      voteAverage: 8.3,
      popularity: 85.6,
      genreIds: [16, 35, 10751],
      genres: [{ id: 16, name: 'Animação' }, { id: 35, name: 'Comédia' }, { id: 10751, name: 'Família' }],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: 'L',
      numberOfSeasons: 1,
      seasons: [
        {
          id: 90301,
          seasonNumber: 1,
          name: 'Temporada 1',
          overview: 'Pequenas invenções, grandes descobertas.',
          episodeCount: 2,
          posterPath: makeCinemaArt('T1', 'Pequenos Inventores', '#1D3320', '#0F1811', '#4ADE80'),
          airDate: '2026-02-01',
          episodes: [
            { id: 903101, seasonNumber: 1, episodeNumber: 1, name: 'A Bicicleta Solar', overview: 'A turma monta uma bicicleta movida a luz do sol.', stillPath: makeCinemaArt('EP 01', 'A Bicicleta Solar', '#1D3320', '#0F1811', '#4ADE80', true), airDate: '2026-02-01', runtime: 18 },
            { id: 903102, seasonNumber: 1, episodeNumber: 2, name: 'O Telescópio de Papelão', overview: 'Uma noite no jardim vira viagem pela Lua.', stillPath: makeCinemaArt('EP 02', 'O Telescópio', '#1D3320', '#0F1811', '#4ADE80', true), airDate: '2026-02-08', runtime: 18 },
          ],
        },
      ],
      cast: [{ id: 601, name: 'Mariana Souza', character: 'Bia (voz)', profilePath: null }],
      directors: ['Clara Mendes'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900110,
      mediaType: 'tv',
      title: 'Linha Vermelha',
      overview: 'Investigação em ritmo acelerado sobre um roubo de arte que cruza São Paulo, Lisboa e Buenos Aires.',
      posterPath: makeCinemaArt('Linha Vermelha', 'Série · Suspense', '#320B10', '#121212', '#FF2638'),
      backdropPath: makeCinemaArt('Linha Vermelha', 'Suspense Policial', '#320B10', '#090909', '#FF2638', true),
      releaseDate: '2025-09-20',
      releaseYear: '2025',
      voteAverage: 8.4,
      popularity: 90.3,
      genreIds: [53, 80, 18],
      genres: [{ id: 53, name: 'Suspense' }, { id: 80, name: 'Crime' }, { id: 18, name: 'Drama' }],
      originalLanguage: 'pt',
      originCountry: ['BR'],
      isBrazilian: true,
      certification: '16',
      numberOfSeasons: 1,
      cast: [{ id: 603, name: 'Rafael Andrade', character: 'Inspetor Paulo', profilePath: null }],
      directors: ['Tiago Ribeiro'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
  {
    details: {
      id: 900111,
      mediaType: 'tv',
      title: 'Sinais na Neblina',
      overview: 'Em uma cidade costeira, transmissões de rádio noturnas começam a prever acontecimentos do dia seguinte.',
      posterPath: makeCinemaArt('Sinais na Neblina', 'Série · Terror', '#1B1C24', '#0A0B0F', '#94A3B8'),
      backdropPath: makeCinemaArt('Sinais na Neblina', 'Terror e Mistério', '#1B1C24', '#090909', '#94A3B8', true),
      releaseDate: '2025-10-30',
      releaseYear: '2025',
      voteAverage: 7.7,
      popularity: 80.1,
      genreIds: [27, 9648, 53],
      genres: [{ id: 27, name: 'Terror' }, { id: 9648, name: 'Mistério' }, { id: 53, name: 'Suspense' }],
      originalLanguage: 'en',
      certification: '18',
      numberOfSeasons: 1,
      cast: [{ id: 604, name: 'Gabriel Costa', character: 'Arthur', profilePath: null }],
      directors: ['Sofia Martins'],
      trailers: [],
      recommendations: [],
      similar: [],
    },
  },
];

// Preenche recomendações e similares cruzados
const allSummaries: MediaItem[] = SEED_ENTRIES.map(({ details }) => ({
  id: details.id,
  mediaType: details.mediaType,
  title: details.title,
  originalTitle: details.originalTitle,
  overview: details.overview,
  posterPath: details.posterPath,
  backdropPath: details.backdropPath,
  releaseDate: details.releaseDate,
  releaseYear: details.releaseYear,
  voteAverage: details.voteAverage,
  popularity: details.popularity,
  genreIds: details.genreIds,
  originalLanguage: details.originalLanguage,
  originCountry: details.originCountry,
  certification: details.certification,
  runtime: details.runtime,
  numberOfSeasons: details.numberOfSeasons,
  isBrazilian: details.isBrazilian,
  isCatalogHighlight: details.isCatalogHighlight,
}));

export const AUTHORIZED_CATALOG_DETAILS: MediaDetails[] = SEED_ENTRIES.map(({ details }) => {
  const related = allSummaries.filter(
    (other) =>
      !(other.id === details.id && other.mediaType === details.mediaType) &&
      other.genreIds.some((g) => details.genreIds.includes(g))
  );
  return {
    ...details,
    recommendations: related.slice(0, 8),
    similar: related.slice(0, 8),
  };
});

export const AUTHORIZED_CATALOG_ITEMS: MediaItem[] = allSummaries;

export const AUTHORIZED_INITIAL_SOURCES: Omit<VideoSourceRecord, 'id' | 'createdAt' | 'updatedAt'>[] =
  SEED_ENTRIES.flatMap((entry) => entry.sources ?? []);

export function searchLocalPeople(query: string): PersonSearchResult[] {
  const norm = query.trim().toLowerCase();
  if (!norm) return [];
  const peopleMap = new Map<number, PersonSearchResult>();

  for (const details of AUTHORIZED_CATALOG_DETAILS) {
    for (const member of details.cast) {
      if (member.name.toLowerCase().includes(norm)) {
        const existing = peopleMap.get(member.id);
        const summary = allSummaries.find((s) => s.id === details.id && s.mediaType === details.mediaType);
        if (existing) {
          if (summary && !existing.knownFor.some((k) => k.id === summary.id)) {
            existing.knownFor.push(summary);
          }
        } else {
          peopleMap.set(member.id, {
            id: member.id,
            name: member.name,
            profilePath: member.profilePath,
            knownForDepartment: 'Atuação / Direção',
            knownFor: summary ? [summary] : [],
          });
        }
      }
    }
  }
  return Array.from(peopleMap.values());
}
