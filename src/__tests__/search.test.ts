import { describe, expect, it } from 'vitest';
import { AUTHORIZED_CATALOG_ITEMS } from '@/data/authorizedCatalog';
import { applyCatalogFilters, matchesNormalizedQuery, normalizeSearchText } from '@/utils/search';
import type { SearchFilters } from '@/types/catalog';

describe('pesquisa e filtros', () => {
  it('normaliza acentos e espaços extras', () => {
    expect(normalizeSearchText('  Ficção   Científica  ')).toBe('ficcao cientifica');
    expect(matchesNormalizedQuery('Caminhos do Sertão', 'sertao')).toBe(true);
    expect(matchesNormalizedQuery('Laboratório Aberto', 'laboratorio aberto')).toBe(true);
  });

  it('aplica filtros combinados de tipo, gênero, idioma e disponibilidade', () => {
    const playable = new Set(['movie:10378', 'movie:45745', 'tv:901001']);
    const filters: SearchFilters = {
      genreId: 16,
      year: '',
      minRating: 8,
      sortBy: 'rating',
      mediaType: 'movie',
      language: 'en',
      onlyPlayable: true,
    };

    const result = applyCatalogFilters(AUTHORIZED_CATALOG_ITEMS, filters, playable);
    expect(result.length).toBe(2);
    expect(result[0].title).toBe('Sintel');
    expect(result[1].title).toBe('Big Buck Bunny');
  });
});
