import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Film,
  FolderOpen,
  Link2,
  Plus,
  Search,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { tmdbService } from '@/services/tmdbService';
import { videoSourceService } from '@/services/videoSourceService';
import { useUIStore } from '@/stores/useUIStore';
import type { MediaItem } from '@/types/catalog';
import type { MediaType, PlaybackType, SourceStatus } from '@/types/database';
import { buildImageUrl, buildPosterPlaceholderSvg } from '@/utils/format';

type SourceFilter = 'all' | 'with-source' | 'without-source';

export function AdminCatalogPage() {
  const pushToast = useUIStore((s) => s.pushToast);
  const settings = useUIStore((s) => s.settings);
  const queryClient = useQueryClient();

  const [mediaType, setMediaType] = useState<'all' | MediaType>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const debouncedQuery = useDebounce(queryText, 300);

  // Modal de gerenciamento de players de um título
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [sourceMode, setSourceMode] = useState<'link' | 'local'>('link');
  const [urlInput, setUrlInput] = useState('');
  const [playbackType, setPlaybackType] = useState<PlaybackType>('mp4');
  const [serverName, setServerName] = useState('Servidor Principal');
  const [language, setLanguage] = useState('pt-BR');
  const [quality, setQuality] = useState('1080p');
  const [seasonNumber, setSeasonNumber] = useState('');
  const [episodeNumber, setEpisodeNumber] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  const { data: allSources = [] } = useQuery({
    queryKey: ['admin-sources'],
    queryFn: () => videoSourceService.listAll(),
  });

  const { data: catalogData, isFetching } = useQuery({
    queryKey: ['admin-catalog', mediaType, debouncedQuery, page],
    queryFn: ({ signal }) => {
      if (debouncedQuery.trim()) {
        return tmdbService.searchMulti(debouncedQuery, page, signal).then((r) => ({
          results: r.items.filter((i) => mediaType === 'all' || i.mediaType === mediaType),
          page: 1,
          totalPages: 1,
          totalResults: r.items.length,
        }));
      }
      if (mediaType === 'movie') {
        return tmdbService.getPopular('movie', page, signal);
      }
      if (mediaType === 'tv') {
        return tmdbService.getPopular('tv', page, signal);
      }
      return tmdbService.getTrending('all', page, signal);
    },
  });

  const sourcesByKey = useMemo(() => {
    const map = new Map<string, typeof allSources>();
    for (const s of allSources) {
      const key = `${s.mediaType}:${s.tmdbId}`;
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [allSources]);

  const items = useMemo(() => {
    const raw = catalogData?.results ?? [];
    if (sourceFilter === 'all') return raw;
    return raw.filter((item) => {
      const list = sourcesByKey.get(`${item.mediaType}:${item.id}`) ?? [];
      const hasActive = list.some((s) => s.status === 'active');
      return sourceFilter === 'with-source' ? hasActive : !hasActive;
    });
  }, [catalogData?.results, sourceFilter, sourcesByKey]);

  const refreshSources = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-sources'] });
    void queryClient.invalidateQueries({ queryKey: ['playable-keys'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SourceStatus }) =>
      videoSourceService.update(id, { status }, settings.trustedEmbedDomains),
    onSuccess: () => {
      refreshSources();
      pushToast('Status do player atualizado.', 'success');
    },
  });

  const removeSourceMutation = useMutation({
    mutationFn: (id: string) => videoSourceService.remove(id),
    onSuccess: () => {
      refreshSources();
      pushToast('Player removido.', 'info');
    },
  });

  const openModal = (item: MediaItem) => {
    setSelectedItem(item);
    setSourceMode('link');
    setUrlInput('');
    setPlaybackType('mp4');
    setServerName('Servidor Principal');
    setLanguage('pt-BR');
    setQuality('1080p');
    setSeasonNumber(item.mediaType === 'tv' ? '1' : '');
    setEpisodeNumber(item.mediaType === 'tv' ? '1' : '');
    setSelectedFileName(null);
  };

  const handleLocalFilePick = (file: File | null) => {
    if (!file) return;
    setSelectedFileName(file.name);
    setUrlInput(`/media/${file.name}`);
    setPlaybackType(file.name.toLowerCase().endsWith('.m3u8') ? 'hls' : 'mp4');
    setServerName('Arquivo Local');
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    try {
      await videoSourceService.create(
        {
          tmdbId: selectedItem.id,
          mediaType: selectedItem.mediaType,
          seasonNumber: selectedItem.mediaType === 'tv' && seasonNumber ? Number(seasonNumber) : null,
          episodeNumber: selectedItem.mediaType === 'tv' && episodeNumber ? Number(episodeNumber) : null,
          title: selectedItem.title,
          url: urlInput,
          playbackType,
          language,
          quality,
          serverName: serverName.trim() || (sourceMode === 'local' ? 'Arquivo Local' : 'Link Autorizado'),
          status: 'active',
          priority: 1,
        },
        settings.trustedEmbedDomains
      );
      setUrlInput('');
      setSelectedFileName(null);
      refreshSources();
      pushToast(`Player adicionado para "${selectedItem.title}"!`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao adicionar player.', 'error');
    }
  };

  const selectedSources = selectedItem
    ? sourcesByKey.get(`${selectedItem.mediaType}:${selectedItem.id}`) ?? []
    : [];

  return (
    <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-10 pt-24 pb-20 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Painel Administrativo
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            Gerenciar Filmes e Players
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pesquise qualquer filme ou série e adicione arquivos locais (`/media/...`) ou links HTTPS autorizados.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-muted">
          Total de players cadastrados: <strong className="text-white">{allSources.length}</strong>
        </div>
      </div>

      {/* Barra de busca e filtros */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar filme ou série pelo nome..."
            className="w-full rounded-xl border border-border bg-surface pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-muted/60 focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {([
            { id: 'all', label: 'Todos' },
            { id: 'movie', label: 'Filmes' },
            { id: 'tv', label: 'Séries' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setMediaType(opt.id);
                setPage(1);
              }}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                mediaType === opt.id
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-surface text-muted hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
            aria-label="Filtrar por player"
            className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-white"
          >
            <option value="all">Todos os status</option>
            <option value="with-source">Com player ativo</option>
            <option value="without-source">Sem player</option>
          </select>
        </div>
      </div>

      {/* Lista de filmes e séries */}
      {isFetching ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
          Carregando catálogo...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
          Nenhum título encontrado com os filtros atuais.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => {
            const itemSources = sourcesByKey.get(`${item.mediaType}:${item.id}`) ?? [];
            const activeCount = itemSources.filter((s) => s.status === 'active').length;
            const poster =
              buildImageUrl(item.posterPath, 'w342') ??
              buildPosterPlaceholderSvg(item.title, item.releaseYear);

            return (
              <div
                key={`${item.mediaType}:${item.id}`}
                className="flex gap-4 rounded-2xl border border-border bg-surface p-3.5"
              >
                <img
                  src={poster}
                  alt={item.title}
                  loading="lazy"
                  className="h-32 w-22 shrink-0 rounded-xl object-cover border border-border bg-card"
                />

                <div className="flex flex-1 flex-col justify-between min-w-0">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted">
                      {item.mediaType === 'movie' ? (
                        <Film className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <Tv className="h-3.5 w-3.5 text-primary" />
                      )}
                      <span>{item.mediaType === 'movie' ? 'Filme' : 'Série'}</span>
                      <span>·</span>
                      <span>{item.releaseYear || 'S/D'}</span>
                      <span>·</span>
                      <span>TMDB #{item.id}</span>
                    </div>
                    <h2 className="truncate text-sm font-bold text-white">{item.title}</h2>
                    <div className="pt-0.5">
                      {activeCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          {activeCount} {activeCount === 1 ? 'player ativo' : 'players ativos'}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-zinc-500/20 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                          Sem player vinculado
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openModal(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Gerenciar players
                    </button>
                    <Link
                      to={`/detalhes/${item.mediaType}/${item.id}`}
                      className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted hover:text-white transition-colors"
                    >
                      Ver página
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Paginação */}
      {!debouncedQuery.trim() && (catalogData?.totalPages ?? 1) > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-xs text-muted">
            Página {page} de {catalogData?.totalPages ?? 1}
          </span>
          <button
            type="button"
            disabled={page >= (catalogData?.totalPages ?? 1)}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      )}

      {/* Modal de adicionar/gerenciar players */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Gerenciar players de ${selectedItem.title}`}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-border bg-surface p-6 shadow-cinema my-auto space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">{selectedItem.title}</h2>
                <p className="text-xs text-muted">
                  TMDB #{selectedItem.id} · {selectedItem.mediaType === 'movie' ? 'Filme' : 'Série'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Fechar"
                className="rounded-lg p-1.5 text-muted hover:bg-card hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Alternar Link vs Arquivo Local */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-card p-1">
              <button
                type="button"
                onClick={() => setSourceMode('link')}
                className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  sourceMode === 'link' ? 'bg-primary text-white' : 'text-muted hover:text-white'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                Link externo (URL)
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('local')}
                className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  sourceMode === 'local' ? 'bg-primary text-white' : 'text-muted hover:text-white'
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Arquivo local
              </button>
            </div>

            <form onSubmit={handleAddSource} className="space-y-3">
              {sourceMode === 'local' ? (
                <div className="space-y-2.5 rounded-xl border border-border bg-card/60 p-3.5">
                  <label className="block text-xs font-medium text-white">
                    Selecione o vídeo no seu computador ou digite o caminho em <code>/media/</code>
                  </label>
                  <input
                    type="file"
                    accept="video/*,.m3u8"
                    onChange={(e) => handleLocalFilePick(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-primary-hover"
                  />
                  {selectedFileName && (
                    <p className="text-[11px] text-amber-300">
                      Copie o arquivo <strong>{selectedFileName}</strong> para a pasta{' '}
                      <code>public/media/</code> do projeto para que o player consiga reproduzi-lo em qualquer navegador.
                    </p>
                  )}
                  <input
                    type="text"
                    required
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="/media/meu-filme.mp4"
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-white"
                  />
                </div>
              ) : (
                <input
                  type="text"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://... (.mp4, .m3u8 ou embed confiável)"
                  className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white"
                />
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <select
                  value={playbackType}
                  onChange={(e) => setPlaybackType(e.target.value as PlaybackType)}
                  className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-white"
                >
                  <option value="mp4">MP4</option>
                  <option value="hls">HLS (.m3u8)</option>
                  <option value="embed">Embed Confiável</option>
                  <option value="external">Link Externo</option>
                  <option value="personal">Servidor Pessoal</option>
                </select>

                <input
                  type="text"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  placeholder="Nome do servidor"
                  className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-white"
                />

                <input
                  type="text"
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                  placeholder="Qualidade (ex.: 1080p)"
                  className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-white"
                />

                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="Idioma (ex.: pt-BR)"
                  className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-white"
                />

                {selectedItem.mediaType === 'tv' && (
                  <>
                    <input
                      type="number"
                      min={1}
                      value={seasonNumber}
                      onChange={(e) => setSeasonNumber(e.target.value)}
                      placeholder="Temporada"
                      className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="number"
                      min={1}
                      value={episodeNumber}
                      onChange={(e) => setEpisodeNumber(e.target.value)}
                      placeholder="Episódio"
                      className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-white"
                    />
                  </>
                )}
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
              >
                <Plus className="h-4 w-4" />
                Salvar player
              </button>
            </form>

            {/* Players já vinculados */}
            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Players vinculados ({selectedSources.length})
              </h3>
              {selectedSources.length === 0 ? (
                <p className="text-xs text-muted">Nenhum player cadastrado para este título ainda.</p>
              ) : (
                <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {selectedSources.map((src) => (
                    <div
                      key={src.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-white">
                          {src.serverName} · {src.playbackType.toUpperCase()} · {src.quality}
                          {src.seasonNumber ? ` · T${src.seasonNumber}E${src.episodeNumber}` : ''}
                        </p>
                        <p className="truncate text-[11px] text-muted">{src.url}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            toggleStatusMutation.mutate({
                              id: src.id,
                              status: src.status === 'active' ? 'inactive' : 'active',
                            })
                          }
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] text-white hover:bg-surface"
                        >
                          {src.status === 'active' ? 'Desativar' : 'Ativar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSourceMutation.mutate(src.id)}
                          aria-label="Remover player"
                          className="rounded-lg border border-red-500/30 p-1.5 text-red-300 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
