import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Search, SlidersHorizontal, UserRound, X } from 'lucide-react';
import { TMDB_GENRES } from '@/config/constants';
import { ContentCard } from '@/components/catalog/ContentCard';
import { SkeletonBox } from '@/components/ui/Skeleton';
import { useDebounce } from '@/hooks/useDebounce';
import { progressService } from '@/services/progressService';
import { filterForProfile, tmdbService } from '@/services/tmdbService';
import { videoSourceService } from '@/services/videoSourceService';
import { useProfileStore } from '@/stores/useProfileStore';
import type { PersonSearchResult, SearchFilters } from '@/types/catalog';
import { applyCatalogFilters } from '@/utils/search';

const INITIAL_FILTERS: SearchFilters = {
  genreId: null,
  year: '',
  minRating: 0,
  sortBy: 'relevance',
  mediaType: 'all',
  language: 'all',
  onlyPlayable: false,
};

const QUICK_SUGGESTIONS = ['Breaking Bad', 'Stranger Things', 'Duna', 'Harry Potter', 'Cidade de Deus', 'Big Buck Bunny'];

export function SearchPage() {
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const profileId = activeProfile?.id ?? '';
  const queryClient = useQueryClient();

  const [queryText, setQueryText] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);
  const [selectedPerson, setSelectedPerson] = useState<PersonSearchResult | null>(null);
  const debouncedQuery = useDebounce(queryText, 300);

  const { data: playableKeys = new Set<string>() } = useQuery({
    queryKey: ['playable-keys'],
    queryFn: () => videoSourceService.getPlayableKeySet(),
  });

  const { data: searchHistory = [] } = useQuery({
    queryKey: ['search-history', profileId],
    queryFn: () => progressService.listSearchHistory(profileId),
    enabled: Boolean(profileId),
  });

  const { data, isFetching } = useQuery({
    queryKey: ['search', debouncedQuery],
    queryFn: ({ signal }) => tmdbService.searchMulti(debouncedQuery, 1, signal),
  });

  useEffect(() => {
    if (profileId && debouncedQuery.trim().length >= 3) {
      void progressService.saveSearchQuery(profileId, debouncedQuery).then(() => {
        void queryClient.invalidateQueries({ queryKey: ['search-history', profileId] });
      });
    }
  }, [debouncedQuery, profileId, queryClient]);

  useEffect(() => {
    setSelectedPerson(null);
  }, [debouncedQuery]);

  const filteredItems = useMemo(() => {
    const baseItems = selectedPerson ? selectedPerson.knownFor : (data?.items ?? []);
    const safeForProfile = filterForProfile(baseItems, activeProfile);
    return applyCatalogFilters(safeForProfile, filters, playableKeys);
  }, [selectedPerson, data?.items, activeProfile, filters, playableKeys]);

  const people = data?.people ?? [];

  const handleRemoveHistory = async (term: string) => {
    if (!profileId) return;
    await progressService.removeSearchQuery(profileId, term);
    void queryClient.invalidateQueries({ queryKey: ['search-history', profileId] });
  };

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  return (
    <div className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12 pt-24 pb-16 space-y-6">
      <div className="space-y-4">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">Pesquisar</h1>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Busque por filmes, séries ou atores..."
              aria-label="Pesquisar filmes, séries ou atores"
              className="w-full rounded-2xl border border-border bg-surface pl-12 pr-10 py-3.5 text-sm sm:text-base text-white placeholder:text-muted/60 focus:border-primary focus:outline-none"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                aria-label="Limpar pesquisa"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-5 py-3.5 text-sm font-semibold transition-colors ${
              filtersOpen
                ? 'border-primary bg-primary/15 text-white'
                : 'border-border bg-surface text-white hover:bg-card'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filtros
          </button>
        </div>

        {/* Sugestões e histórico */}
        <div className="flex flex-wrap items-center gap-2">
          {searchHistory.length > 0 && (
            <>
              <span className="inline-flex items-center gap-1 text-xs text-muted mr-1">
                <Clock className="h-3.5 w-3.5" />
                Recentes:
              </span>
              {searchHistory.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs text-white"
                >
                  <button
                    type="button"
                    onClick={() => setQueryText(term)}
                    className="hover:text-primary"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemoveHistory(term)}
                    aria-label={`Remover ${term} do histórico`}
                    className="text-muted hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </>
          )}

          {!queryText && (
            <>
              <span className="text-xs text-muted ml-1">Sugestões:</span>
              {QUICK_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQueryText(s)}
                  className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted hover:border-primary/60 hover:text-white transition-colors"
                >
                  {s}
                </button>
              ))}
            </>
          )}
        </div>

        {/* Painel com os 7 filtros obrigatórios */}
        {filtersOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-border bg-surface p-4">
            <select
              value={filters.mediaType}
              onChange={(e) => setFilters((f) => ({ ...f, mediaType: e.target.value as SearchFilters['mediaType'] }))}
              aria-label="Tipo de conteúdo"
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
            >
              <option value="all">Todos os tipos</option>
              <option value="movie">Filmes</option>
              <option value="tv">Séries</option>
            </select>

            <select
              value={filters.genreId ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, genreId: e.target.value ? Number(e.target.value) : null }))}
              aria-label="Gênero"
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
            >
              <option value="">Todos os gêneros</option>
              {TMDB_GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="Ano (ex.: 2025)"
              aria-label="Ano de lançamento"
              value={filters.year}
              onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white placeholder:text-muted/60"
            />

            <select
              value={filters.minRating}
              onChange={(e) => setFilters((f) => ({ ...f, minRating: Number(e.target.value) }))}
              aria-label="Avaliação mínima"
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
            >
              <option value={0}>Qualquer avaliação</option>
              <option value={6}>Nota 6+</option>
              <option value={7}>Nota 7+</option>
              <option value={8}>Nota 8+</option>
            </select>

            <select
              value={filters.language}
              onChange={(e) => setFilters((f) => ({ ...f, language: e.target.value as SearchFilters['language'] }))}
              aria-label="Idioma original"
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
            >
              <option value="all">Qualquer idioma</option>
              <option value="pt">Português</option>
              <option value="en">Inglês</option>
              <option value="es">Espanhol</option>
              <option value="ja">Japonês</option>
              <option value="ko">Coreano</option>
            </select>

            <select
              value={filters.sortBy}
              onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value as SearchFilters['sortBy'] }))}
              aria-label="Ordenação"
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
            >
              <option value="relevance">Relevância</option>
              <option value="popularity">Popularidade</option>
              <option value="rating">Maior avaliação</option>
              <option value="newest">Mais recentes</option>
            </select>

            <label className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-white cursor-pointer">
              <input
                type="checkbox"
                checked={filters.onlyPlayable}
                onChange={(e) => setFilters((f) => ({ ...f, onlyPlayable: e.target.checked }))}
                className="h-4 w-4 accent-primary"
              />
              Somente disponíveis
            </label>

            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-border px-3 py-2 text-sm text-muted hover:text-white"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </div>

      {/* Resultados de Atores/Pessoas */}
      {people.length > 0 && (
        <section className="space-y-3" aria-label="Atores encontrados">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-white">Pessoas e elenco</h2>
            {selectedPerson && (
              <button
                type="button"
                onClick={() => setSelectedPerson(null)}
                className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-white hover:bg-primary/25"
              >
                Filtrando por: {selectedPerson.name}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {people.map((person) => {
              const active = selectedPerson?.id === person.id;
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => setSelectedPerson(active ? null : person)}
                  className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-primary bg-primary/15'
                      : 'border-border bg-surface hover:border-white/30'
                  }`}
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-card text-primary">
                    <UserRound className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{person.name}</p>
                    <p className="text-[11px] text-muted">{person.knownForDepartment}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Grade de Títulos */}
      {isFetching ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBox key={i} className="aspect-[2/3] w-full" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-12 text-center">
          <p className="text-lg font-bold text-white">Nenhum resultado encontrado</p>
          <p className="mt-1 text-sm text-muted">
            Verifique a grafia ou tente remover alguns filtros.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted">
            {filteredItems.length} {filteredItems.length === 1 ? 'resultado' : 'resultados'}
            {debouncedQuery.trim() ? ` para "${debouncedQuery.trim()}"` : ' no catálogo'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {filteredItems.map((item) => (
              <ContentCard
                key={`${item.mediaType}:${item.id}`}
                item={item}
                playable={playableKeys.has(`${item.mediaType}:${item.id}`)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
