import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Copy,
  Film,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { adminService } from '@/services/adminService';
import { tmdbService } from '@/services/tmdbService';
import { parseImportSources, videoSourceService } from '@/services/videoSourceService';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUIStore } from '@/stores/useUIStore';
import type { MediaType, PlaybackType, SourceStatus } from '@/types/database';
import type { SourceImportPreviewRow } from '@/types/player';
import { formatPtBrDate } from '@/utils/format';

type AdminTab = 'overview' | 'users' | 'sources' | 'import' | 'featured' | 'settings';

export function AdminPage() {
  const user = useAuthStore((s) => s.user);
  const settings = useUIStore((s) => s.settings);
  const setGlobalSettings = useUIStore((s) => s.setSettings);
  const pushToast = useUIStore((s) => s.pushToast);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState<AdminTab>(() => {
    const requested = searchParams.get('tab');
    if (requested === 'sources' || requested === 'users' || requested === 'import' || requested === 'featured' || requested === 'settings') {
      return requested;
    }
    return 'overview';
  });

  // Convites
  const [inviteEmail, setInviteEmail] = useState('');
  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);

  // Formulário de fonte de vídeo
  const [tmdbIdInput, setTmdbIdInput] = useState('');
  const [mediaTypeInput, setMediaTypeInput] = useState<MediaType>('movie');
  const [titleInput, setTitleInput] = useState('');
  const [seasonInput, setSeasonInput] = useState('');
  const [episodeInput, setEpisodeInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [playbackTypeInput, setPlaybackTypeInput] = useState<PlaybackType>('mp4');
  const [languageInput, setLanguageInput] = useState('pt-BR');
  const [qualityInput, setQualityInput] = useState('1080p');
  const [serverNameInput, setServerNameInput] = useState('Servidor Autorizado');
  const [priorityInput, setPriorityInput] = useState('1');
  const [fetchingTmdb, setFetchingTmdb] = useState(false);

  // Pré-preenche automaticamente ao vir de /detalhes/:type/:id -> "Vincular fonte no Admin"
  useEffect(() => {
    const qTab = searchParams.get('tab');
    const qId = searchParams.get('tmdbId');
    const qType = searchParams.get('type') === 'tv' ? 'tv' : 'movie';
    if (qTab === 'sources') {
      setTab('sources');
    }
    if (qId && /^\d+$/.test(qId)) {
      const numericId = Number(qId);
      setTmdbIdInput(qId);
      setMediaTypeInput(qType);
      setFetchingTmdb(true);
      void tmdbService
        .getDetails(qType, numericId)
        .then((details) => {
          if (details) setTitleInput(details.title);
        })
        .finally(() => setFetchingTmdb(false));
    }
  }, [searchParams]);

  // Importação em lote CSV/JSON
  const [importFormat, setImportFormat] = useState<'csv' | 'json'>('csv');
  const [importRaw, setImportRaw] = useState(
    'tmdb_id,media_type,season_number,episode_number,title,url,playback_type,language,quality,server_name,priority\n10378,movie,,,Big Buck Bunny,/media/cinehouse-demo.mp4,mp4,pt-BR,720p,Servidor CSV Teste,2'
  );
  const [importPreview, setImportPreview] = useState<SourceImportPreviewRow[]>([]);

  // Destaques
  const [featTmdbId, setFeatTmdbId] = useState('');
  const [featType, setFeatType] = useState<MediaType>('movie');

  // Configurações globais
  const [platformName, setPlatformName] = useState(settings.platformName);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl ?? '');
  const [trustedDomains, setTrustedDomains] = useState(settings.trustedEmbedDomains.join(', '));

  const { data: stats } = useQuery({ queryKey: ['admin-stats'], queryFn: () => adminService.getStats() });
  const { data: members = [] } = useQuery({ queryKey: ['admin-members'], queryFn: () => adminService.listMembers() });
  const { data: invitations = [] } = useQuery({ queryKey: ['admin-invites'], queryFn: () => adminService.listInvitations() });
  const { data: sources = [] } = useQuery({ queryKey: ['admin-sources'], queryFn: () => videoSourceService.listAll() });
  const { data: featured = [] } = useQuery({ queryKey: ['featured-content'], queryFn: () => adminService.listFeatured() });
  const { data: errors = [] } = useQuery({ queryKey: ['admin-errors'], queryFn: () => adminService.listPlaybackErrors() });

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-sources'] });
    void queryClient.invalidateQueries({ queryKey: ['playable-keys'] });
    void queryClient.invalidateQueries({ queryKey: ['featured-content'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-errors'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-members'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-invites'] });
  };

  const handleLookupTmdb = async () => {
    const id = Number(tmdbIdInput);
    if (!Number.isInteger(id) || id <= 0) {
      pushToast('Informe um ID numérico válido do TMDB.', 'error');
      return;
    }
    setFetchingTmdb(true);
    try {
      const details = await tmdbService.getDetails(mediaTypeInput, id);
      if (details) {
        setTitleInput(details.title);
        pushToast(`Dados preenchidos: ${details.title} (${details.releaseYear || 'sem ano'}).`, 'success');
      } else {
        pushToast('ID não encontrado no TMDB ou catálogo local.', 'info');
      }
    } finally {
      setFetchingTmdb(false);
    }
  };

  const handleCreateSource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await videoSourceService.create(
        {
          tmdbId: Number(tmdbIdInput),
          mediaType: mediaTypeInput,
          seasonNumber: mediaTypeInput === 'tv' && seasonInput ? Number(seasonInput) : null,
          episodeNumber: mediaTypeInput === 'tv' && episodeInput ? Number(episodeInput) : null,
          title: titleInput || null,
          url: urlInput,
          playbackType: playbackTypeInput,
          language: languageInput,
          quality: qualityInput,
          serverName: serverNameInput,
          priority: Number(priorityInput) || 1,
          status: 'active',
        },
        settings.trustedEmbedDomains
      );
      setUrlInput('');
      setTitleInput('');
      refreshAll();
      pushToast('Fonte de vídeo cadastrada com sucesso!', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao cadastrar fonte.', 'error');
    }
  };

  const toggleSourceStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SourceStatus }) =>
      videoSourceService.update(id, { status }, settings.trustedEmbedDomains),
    onSuccess: () => {
      refreshAll();
      pushToast('Status da fonte atualizado.', 'success');
    },
  });

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.householdId) return;
    try {
      const inv = await adminService.createInvitation(user.householdId, inviteEmail);
      setLatestInviteUrl(inv.inviteUrl ?? null);
      setInviteEmail('');
      refreshAll();
      pushToast('Convite criado! Copie e envie ao familiar.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Não foi possível criar o convite.', 'error');
    }
  };

  const handlePreviewImport = () => {
    const rows = parseImportSources(importRaw, importFormat, settings.trustedEmbedDomains);
    setImportPreview(rows);
  };

  const handleConfirmImport = async () => {
    const validRows = importPreview.filter((r) => r.valid && r.data);
    if (validRows.length === 0) {
      pushToast('Nenhuma linha válida para importar.', 'error');
      return;
    }
    let count = 0;
    for (const row of validRows) {
      await videoSourceService.create(row.data!, settings.trustedEmbedDomains);
      count++;
    }
    setImportPreview([]);
    refreshAll();
    pushToast(`${count} fonte(s) importada(s) com sucesso!`, 'success');
  };

  const handleAddFeatured = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = Number(featTmdbId);
    const details = await tmdbService.getDetails(featType, id);
    if (!details) {
      pushToast('Conteúdo não encontrado para destacar.', 'error');
      return;
    }
    await adminService.saveFeatured({
      tmdbId: details.id,
      mediaType: details.mediaType,
      title: details.title,
      overview: details.overview,
      backdropPath: details.backdropPath,
      posterPath: details.posterPath,
      releaseYear: details.releaseYear,
      sortOrder: featured.length + 1,
      active: true,
    });
    setFeatTmdbId('');
    refreshAll();
    pushToast(`${details.title} adicionado aos destaques!`, 'success');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await adminService.updateSettings({
        platformName,
        logoUrl: logoUrl.trim() || null,
        trustedEmbedDomains: trustedDomains
          .split(',')
          .map((d) => d.trim().toLowerCase())
          .filter(Boolean),
      });
      setGlobalSettings(updated);
      pushToast('Configurações da plataforma atualizadas!', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao salvar configurações.', 'error');
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Resumo e Erros', icon: BarChart3 },
    { id: 'users', label: 'Família e Convites', icon: Users },
    { id: 'sources', label: 'Fontes de Vídeo', icon: Film },
    { id: 'import', label: 'Importar CSV/JSON', icon: Upload },
    { id: 'featured', label: 'Destaques', icon: Sparkles },
    { id: 'settings', label: 'Plataforma', icon: Settings },
  ];

  return (
    <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-10 pt-24 pb-20 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            Painel Administrativo
          </h1>
          <p className="mt-1 text-sm text-muted">
            Gerencie convites familiares, fontes autorizadas, destaques e configurações globais.
          </p>
        </div>
        <Link
          to="/admin/catalogo"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
        >
          <Film className="h-4 w-4" />
          Gerenciar filmes e players
        </Link>
      </div>

      {/* Navegação de abas */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === id
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-surface text-muted hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ABA: RESUMO E ERROS */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Membros ativos', value: stats?.totalMembers ?? 0 },
              { label: 'Perfis criados', value: stats?.totalProfiles ?? 0 },
              { label: 'Fontes ativas', value: stats?.activeSources ?? 0 },
              { label: 'Fontes inativas', value: stats?.inactiveSources ?? 0 },
              { label: 'Destaques na home', value: stats?.featuredCount ?? 0 },
              { label: 'Erros em aberto', value: stats?.openErrors ?? 0 },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-border bg-surface p-5">
                <p className="text-xs text-muted">{card.label}</p>
                <p className="mt-2 font-display text-3xl font-extrabold text-white">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-bold text-white">Erros recentes de reprodução</h2>
            </div>
            {errors.length === 0 ? (
              <p className="text-sm text-muted">Nenhum erro registrado até o momento.</p>
            ) : (
              <div className="space-y-2">
                {errors.map((err) => (
                  <div
                    key={err.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {err.errorCode} · TMDB #{err.tmdbId} ({err.mediaType})
                      </p>
                      <p className="text-muted">{err.errorMessage}</p>
                    </div>
                    {!err.resolved ? (
                      <button
                        type="button"
                        onClick={() => void adminService.resolvePlaybackError(err.id).then(refreshAll)}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-emerald-300"
                      >
                        Marcar resolvido
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Resolvido
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA: FAMÍLIA E CONVITES */}
      {tab === 'users' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateInvite} className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <h2 className="text-base font-bold text-white">Convidar familiar</h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="emaildofamiliar@exemplo.com"
                className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                <Plus className="h-4 w-4" />
                Gerar convite
              </button>
            </div>
            {latestInviteUrl && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <span className="flex-1 truncate font-mono">{latestInviteUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(latestInviteUrl);
                    pushToast('Link de convite copiado!', 'success');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                >
                  <Copy className="h-3.5 w-3.5" /> Copiar
                </button>
              </div>
            )}
          </form>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <h2 className="text-base font-bold text-white">Membros da família</h2>
            <div className="space-y-2">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-white">{m.email}</p>
                    <p className="text-xs text-muted">
                      Papel: {m.platformRole === 'admin' ? 'Administrador' : 'Familiar'} · Status: {m.status}
                    </p>
                  </div>
                  {m.platformRole !== 'admin' && (
                    <button
                      type="button"
                      onClick={() =>
                        void adminService
                          .toggleMemberAccess(m.id, m.status === 'active' ? 'revoked' : 'active')
                          .then(refreshAll)
                      }
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-white hover:bg-surface"
                    >
                      {m.status === 'active' ? 'Revogar acesso' : 'Reativar acesso'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <h2 className="text-base font-bold text-white">Histórico de convites</h2>
            {invitations.length === 0 ? (
              <p className="text-sm text-muted">Nenhum convite gerado ainda.</p>
            ) : (
              <div className="space-y-2">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{inv.email}</p>
                      <p className="text-muted">
                        Status: {inv.status} · Expira em {formatPtBrDate(inv.expiresAt)}
                      </p>
                    </div>
                    {inv.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void adminService.revokeInvitation(inv.id).then(refreshAll)}
                        className="rounded-lg border border-red-500/35 px-3 py-1 text-red-300 hover:bg-red-500/10"
                      >
                        Revogar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA: FONTES DE VÍDEO */}
      {tab === 'sources' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateSource} className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <h2 className="text-base font-bold text-white">Cadastrar fonte autorizada por ID do TMDB</h2>

            <div className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <div className="flex gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  value={tmdbIdInput}
                  onChange={(e) => setTmdbIdInput(e.target.value)}
                  placeholder="ID do TMDB"
                  className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleLookupTmdb()}
                  disabled={fetchingTmdb}
                  title="Preencher automaticamente pelo TMDB"
                  className="inline-flex shrink-0 items-center justify-center rounded-xl border border-border bg-card px-3 text-white hover:border-primary"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>

              <select
                value={mediaTypeInput}
                onChange={(e) => setMediaTypeInput(e.target.value as MediaType)}
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
              >
                <option value="movie">Filme</option>
                <option value="tv">Série</option>
              </select>

              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Título (auto-preenchido)"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white sm:col-span-2"
              />

              {mediaTypeInput === 'tv' && (
                <>
                  <input
                    type="number"
                    min={1}
                    value={seasonInput}
                    onChange={(e) => setSeasonInput(e.target.value)}
                    placeholder="Temporada"
                    className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    value={episodeInput}
                    onChange={(e) => setEpisodeInput(e.target.value)}
                    placeholder="Episódio"
                    className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
                  />
                </>
              )}

              <input
                type="text"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://... (.mp4, .m3u8 ou embed confiável)"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white sm:col-span-2"
              />

              <select
                value={playbackTypeInput}
                onChange={(e) => setPlaybackTypeInput(e.target.value as PlaybackType)}
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
              >
                <option value="mp4">MP4 Autorizado</option>
                <option value="hls">HLS (.m3u8)</option>
                <option value="embed">Embed Confiável</option>
                <option value="external">Link Externo Oficial</option>
                <option value="personal">Servidor Pessoal</option>
              </select>

              <input
                type="text"
                value={serverNameInput}
                onChange={(e) => setServerNameInput(e.target.value)}
                placeholder="Nome do servidor"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
              />

              <input
                type="text"
                value={languageInput}
                onChange={(e) => setLanguageInput(e.target.value)}
                placeholder="Idioma (ex.: pt-BR)"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
              />

              <input
                type="text"
                value={qualityInput}
                onChange={(e) => setQualityInput(e.target.value)}
                placeholder="Qualidade (ex.: 1080p)"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
              />

              <input
                type="number"
                min={1}
                max={100}
                value={priorityInput}
                onChange={(e) => setPriorityInput(e.target.value)}
                placeholder="Prioridade"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <Plus className="h-4 w-4" />
              Salvar fonte de vídeo
            </button>
          </form>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3 overflow-x-auto">
            <h2 className="text-base font-bold text-white">Fontes cadastradas ({sources.length})</h2>
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-border text-muted">
                <tr>
                  <th className="py-2 pr-3">Título / TMDB</th>
                  <th className="py-2 pr-3">Tipo</th>
                  <th className="py-2 pr-3">Servidor</th>
                  <th className="py-2 pr-3">Idioma / Qual.</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sources.map((src) => (
                  <tr key={src.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-white">{src.title || `TMDB #${src.tmdbId}`}</p>
                      <p className="text-muted">
                        #{src.tmdbId} · {src.mediaType}
                        {src.seasonNumber ? ` · T${src.seasonNumber}E${src.episodeNumber}` : ''}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 uppercase text-white">{src.playbackType}</td>
                    <td className="py-2.5 pr-3 text-white">{src.serverName}</td>
                    <td className="py-2.5 pr-3 text-muted">
                      {src.language} · {src.quality}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          src.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-zinc-500/20 text-zinc-300'
                        }`}
                      >
                        {src.status === 'active' ? 'Ativa' : 'Inativa'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() =>
                          toggleSourceStatus.mutate({
                            id: src.id,
                            status: src.status === 'active' ? 'inactive' : 'active',
                          })
                        }
                        className="rounded-lg border border-border px-2.5 py-1 text-white hover:bg-card"
                      >
                        {src.status === 'active' ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void videoSourceService.remove(src.id).then(refreshAll)}
                        aria-label="Remover fonte"
                        className="rounded-lg border border-red-500/30 p-1.5 text-red-300 hover:bg-red-500/10 align-middle"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA: IMPORTAÇÃO CSV / JSON */}
      {tab === 'import' && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-white">Importação em lote de fontes autorizadas</h2>
            <select
              value={importFormat}
              onChange={(e) => {
                const next = e.target.value as 'csv' | 'json';
                setImportFormat(next);
                setImportPreview([]);
              }}
              aria-label="Formato de importação"
              className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-white"
            >
              <option value="csv">Formato CSV</option>
              <option value="json">Formato JSON</option>
            </select>
          </div>

          <textarea
            rows={7}
            value={importRaw}
            onChange={(e) => setImportRaw(e.target.value)}
            aria-label="Dados para importação em lote"
            className="w-full rounded-xl border border-border bg-card p-3 font-mono text-xs text-white focus:border-primary focus:outline-none"
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handlePreviewImport}
              className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-white hover:bg-border"
            >
              Validar e visualizar prévia
            </button>
            {importPreview.some((r) => r.valid) && (
              <button
                type="button"
                onClick={() => void handleConfirmImport()}
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Confirmar importação ({importPreview.filter((r) => r.valid).length} válidas)
              </button>
            )}
          </div>

          {importPreview.length > 0 && (
            <div className="space-y-2 pt-2">
              {importPreview.map((row) => (
                <div
                  key={row.rowNumber}
                  className={`rounded-xl border p-3 text-xs ${
                    row.valid
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      : 'border-red-500/35 bg-red-500/10 text-red-200'
                  }`}
                >
                  <p className="font-semibold">
                    Linha {row.rowNumber}: {row.valid ? 'Válida' : 'Inválida'}
                  </p>
                  {row.valid && row.data && (
                    <p className="opacity-90">
                      TMDB #{row.data.tmdbId} ({row.data.mediaType}) · {row.data.serverName} · {row.data.playbackType}
                    </p>
                  )}
                  {!row.valid && <p>{row.errors.join(' ')}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ABA: DESTAQUES */}
      {tab === 'featured' && (
        <div className="space-y-5">
          <form onSubmit={handleAddFeatured} className="rounded-2xl border border-border bg-surface p-5 flex flex-wrap gap-3 items-end">
            <div>
              <label className="mb-1 block text-xs text-muted">ID do TMDB</label>
              <input
                type="number"
                required
                min={1}
                value={featTmdbId}
                onChange={(e) => setFeatTmdbId(e.target.value)}
                placeholder="Ex.: 10378"
                className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Tipo</label>
              <select
                value={featType}
                onChange={(e) => setFeatType(e.target.value as MediaType)}
                className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white"
              >
                <option value="movie">Filme</option>
                <option value="tv">Série</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Adicionar destaque
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featured.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
                <div className="min-w-0">
                  <p className="truncate font-bold text-white">{f.title}</p>
                  <p className="text-xs text-muted">
                    #{f.tmdbId} · {f.mediaType} · {f.releaseYear}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void adminService.removeFeatured(f.id).then(refreshAll)}
                  aria-label={`Remover destaque ${f.title}`}
                  className="rounded-lg border border-red-500/30 p-2 text-red-300 hover:bg-red-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABA: CONFIGURAÇÕES DA PLATAFORMA */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="max-w-xl rounded-2xl border border-border bg-surface p-5 space-y-4">
          <h2 className="text-base font-bold text-white">Identidade e segurança da plataforma</h2>

          <div>
            <label htmlFor="admin-platform-name" className="mb-1 block text-xs text-muted">
              Nome da plataforma
            </label>
            <input
              id="admin-platform-name"
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <label htmlFor="admin-logo-url" className="mb-1 block text-xs text-muted">
              URL do logotipo personalizado (opcional)
            </label>
            <input
              id="admin-logo-url"
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <label htmlFor="admin-trusted-domains" className="mb-1 block text-xs text-muted">
              Domínios confiáveis para embed (separados por vírgula)
            </label>
            <textarea
              id="admin-trusted-domains"
              rows={3}
              value={trustedDomains}
              onChange={(e) => setTrustedDomains(e.target.value)}
              className="w-full rounded-xl border border-border bg-card p-3 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-hover"
          >
            Salvar alterações
          </button>
        </form>
      )}
    </div>
  );
}
