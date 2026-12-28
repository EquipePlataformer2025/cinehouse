import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  Film,
  Link2,
  Play,
  Plus,
  Share2,
  Star,
} from 'lucide-react';
import { ContentCarousel } from '@/components/catalog/ContentCarousel';
import { MaturityBadge } from '@/components/ui/MaturityBadge';
import { SkeletonBox } from '@/components/ui/Skeleton';
import { progressService } from '@/services/progressService';
import { filterForProfile, tmdbService } from '@/services/tmdbService';
import { videoSourceService } from '@/services/videoSourceService';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { useUIStore } from '@/stores/useUIStore';
import type { MediaType } from '@/types/database';
import { buildImageUrl, buildPosterPlaceholderSvg, formatRuntime, formatTimecode } from '@/utils/format';
import { safeExternalUrl } from '@/utils/security';

export function DetailsPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const navigate = useNavigate();
  const mediaType: MediaType = type === 'tv' ? 'tv' : 'movie';
  const tmdbId = Number(id);

  const user = useAuthStore((s) => s.user);
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const profileId = activeProfile?.id ?? '';
  const openTrailer = useUIStore((s) => s.openTrailer);
  const pushToast = useUIStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [selectedSeason, setSelectedSeason] = useState(1);

  const { data: details, isLoading } = useQuery({
    queryKey: ['details', mediaType, tmdbId],
    queryFn: ({ signal }) => tmdbService.getDetails(mediaType, tmdbId, signal),
    enabled: Number.isFinite(tmdbId) && tmdbId > 0,
  });

  const { data: allSources = [] } = useQuery({
    queryKey: ['sources', mediaType, tmdbId],
    queryFn: () => videoSourceService.findSources(tmdbId, mediaType),
    enabled: Number.isFinite(tmdbId) && tmdbId > 0,
  });

  const { data: playableKeys = new Set<string>() } = useQuery({
    queryKey: ['playable-keys'],
    queryFn: () => videoSourceService.getPlayableKeySet(),
  });

  const { data: episodes = [] } = useQuery({
    queryKey: ['episodes', tmdbId, selectedSeason],
    queryFn: ({ signal }) => tmdbService.getSeasonEpisodes(tmdbId, selectedSeason, signal),
    enabled: mediaType === 'tv' && Number.isFinite(tmdbId) && tmdbId > 0,
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites', profileId],
    queryFn: () => progressService.listFavorites(profileId),
    enabled: Boolean(profileId),
  });

  const { data: progressAll = [] } = useQuery({
    queryKey: ['progress', profileId],
    queryFn: () => progressService.listProgress(profileId),
    enabled: Boolean(profileId),
  });

  const { data: ratings = [] } = useQuery({
    queryKey: ['ratings', profileId],
    queryFn: () => progressService.listRatings(profileId),
    enabled: Boolean(profileId),
  });

  const isFavorite = favorites.some((f) => f.tmdbId === tmdbId && f.mediaType === mediaType);
  const userRating = ratings.find((r) => r.tmdbId === tmdbId && r.mediaType === mediaType)?.rating ?? 0;

  const movieProgress = progressAll.find(
    (p) => p.tmdbId === tmdbId && p.mediaType === mediaType && p.seasonNumber === 0
  );

  const toggleFavoriteMutation = useMutation({
    mutationFn: () => progressService.toggleFavorite(profileId, details!),
    onSuccess: (added) => {
      void queryClient.invalidateQueries({ queryKey: ['favorites', profileId] });
      pushToast(added ? 'Adicionado à Minha lista.' : 'Removido da Minha lista.', 'success');
    },
  });

  const rateMutation = useMutation({
    mutationFn: (stars: number) => progressService.setRating(profileId, details!, stars),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ratings', profileId] });
      pushToast('Avaliação registrada!', 'success');
    },
  });

  const markEpisodeWatchedMutation = useMutation({
    mutationFn: ({ seasonNumber, episodeNumber, title, watched }: { seasonNumber: number; episodeNumber: number; title: string; watched: boolean }) =>
      progressService.saveProgress({
        profileId,
        tmdbId,
        mediaType: 'tv',
        seasonNumber,
        episodeNumber,
        title: details?.title ?? '',
        episodeTitle: title,
        posterPath: details?.posterPath ?? null,
        backdropPath: details?.backdropPath ?? null,
        currentSeconds: watched ? 600 : 0,
        durationSeconds: 600,
        genreIds: details?.genreIds ?? [],
        forceCompleted: watched,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['progress', profileId] });
    },
  });

  if (isLoading) {
    return (
      <div className="pt-24 px-4 sm:px-6 lg:px-12 space-y-6">
        <SkeletonBox className="h-[420px] w-full" />
        <SkeletonBox className="h-10 w-72" />
      </div>
    );
  }

  if (!details) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="h-12 w-12 text-muted mb-3" />
        <h1 className="text-xl font-bold text-white">Título não encontrado</h1>
        <p className="text-sm text-muted mt-1 mb-5">O conteúdo solicitado não está disponível neste catálogo.</p>
        <Link to="/" className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white">
          Voltar ao início
        </Link>
      </div>
    );
  }

  const hasActiveSource = allSources.length > 0;
  const officialTrailer = details.trailers[0];
  const backdropUrl = buildImageUrl(details.backdropPath ?? details.posterPath, 'original');
  const posterUrl = buildImageUrl(details.posterPath, 'w500') ?? buildPosterPlaceholderSvg(details.title);

  const episodeSourceExists = (sNum: number, eNum: number) =>
    allSources.some((src) => src.seasonNumber === sNum && src.episodeNumber === eNum);

  const firstPlayableEpisode =
    mediaType === 'tv'
      ? allSources.find((src) => src.seasonNumber && src.episodeNumber)
      : undefined;

  const nextRecommendedEpisode =
    mediaType === 'tv'
      ? episodes.find((ep) => {
          const epProg = progressAll.find(
            (p) => p.tmdbId === tmdbId && p.mediaType === 'tv' && p.seasonNumber === ep.seasonNumber && p.episodeNumber === ep.episodeNumber
          );
          return !epProg?.completed && episodeSourceExists(ep.seasonNumber, ep.episodeNumber);
        })
      : undefined;

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: details.title, text: details.overview, url: shareUrl });
        return;
      } catch {
        // cancelado
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast('Link copiado para a área de transferência!', 'success');
    } catch {
      pushToast('Copie o endereço na barra do navegador.', 'info');
    }
  };

  return (
    <div className="pb-16">
      {/* Banner */}
      <section className="relative min-h-[480px] sm:min-h-[540px] w-full overflow-hidden bg-surface">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={details.title}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-hero-left" />
        <div className="absolute inset-0 bg-hero-bottom" />

        <div className="relative z-10 mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12 pt-24 pb-12">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mb-6 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/45 px-3.5 py-2 text-xs font-semibold text-white hover:bg-black/70 backdrop-blur-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>

          <div className="flex flex-col md:flex-row gap-6 lg:gap-10 items-start">
            <img
              src={posterUrl}
              alt={details.title}
              className="hidden sm:block w-44 lg:w-56 shrink-0 rounded-2xl border border-white/15 shadow-cinema aspect-[2/3] object-cover"
            />

            <div className="flex-1 space-y-4 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-white/85">
                <span className="rounded bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                  {mediaType === 'movie' ? 'Filme' : 'Série'}
                </span>
                {details.releaseYear && <span>{details.releaseYear}</span>}
                <MaturityBadge rating={details.certification} />
                {details.runtime && <span>{formatRuntime(details.runtime)}</span>}
                {details.numberOfSeasons && (
                  <span>
                    {details.numberOfSeasons} {details.numberOfSeasons === 1 ? 'temporada' : 'temporadas'}
                  </span>
                )}
                {details.voteAverage > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                    <Star className="h-4 w-4 fill-amber-400" />
                    {details.voteAverage.toFixed(1)}
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                {details.title}
              </h1>

              {details.genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {details.genres.map((g) => (
                    <span
                      key={g.id}
                      className="rounded-full border border-white/20 bg-black/35 px-3 py-1 text-xs font-medium text-white/90"
                    >
                      {g.name}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-sm sm:text-base text-white/85 leading-relaxed">{details.overview}</p>

              {/* Ações principais — nunca exibe botão Assistir falso se não houver fonte */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {hasActiveSource ? (
                  mediaType === 'movie' ? (
                    <Link
                      to={`/assistir/movie/${tmdbId}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-glow hover:bg-primary-hover transition-colors"
                    >
                      <Play className="h-4 w-4 fill-white" />
                      {movieProgress && !movieProgress.completed && movieProgress.currentSeconds > 5
                        ? `Continuar (${formatTimecode(movieProgress.currentSeconds)})`
                        : 'Assistir agora'}
                    </Link>
                  ) : (
                    <Link
                      to={`/assistir/tv/${tmdbId}?s=${nextRecommendedEpisode?.seasonNumber ?? firstPlayableEpisode?.seasonNumber ?? 1}&e=${nextRecommendedEpisode?.episodeNumber ?? firstPlayableEpisode?.episodeNumber ?? 1}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-glow hover:bg-primary-hover transition-colors"
                    >
                      <Play className="h-4 w-4 fill-white" />
                      {nextRecommendedEpisode
                        ? `Assistir T${nextRecommendedEpisode.seasonNumber} E${nextRecommendedEpisode.episodeNumber}`
                        : 'Assistir série'}
                    </Link>
                  )
                ) : (
                  <div
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-xs sm:text-sm font-medium text-amber-200"
                    role="status"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                    Indisponível para reprodução — nenhuma fonte autorizada cadastrada
                  </div>
                )}

                {officialTrailer && (
                  <button
                    type="button"
                    onClick={() => openTrailer(officialTrailer.key, details.title)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-surface/85 px-5 py-3 text-sm font-semibold text-white hover:bg-card transition-colors"
                  >
                    <Film className="h-4 w-4" />
                    Trailer oficial
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleFavoriteMutation.mutate()}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-surface/85 px-4 py-3 text-sm font-semibold text-white hover:bg-card transition-colors"
                >
                  {isFavorite ? <Check className="h-4 w-4 text-primary" /> : <Plus className="h-4 w-4" />}
                  {isFavorite ? 'Na minha lista' : 'Minha lista'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleShare()}
                  aria-label="Compartilhar"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-surface/85 px-4 py-3 text-sm font-semibold text-white hover:bg-card transition-colors"
                >
                  <Share2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Compartilhar</span>
                </button>
              </div>

              {/* Avaliação do perfil (alimenta o motor de recomendações) */}
              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-muted">
                <span>Sua avaliação:</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => rateMutation.mutate(star)}
                      aria-label={`Avaliar com ${star} estrela(s)`}
                      className="p-0.5 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= userRating ? 'fill-amber-400 text-amber-400' : 'text-muted'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs text-muted">
                {details.directors.length > 0 && (
                  <p>
                    <strong className="text-white">Direção:</strong> {details.directors.join(', ')}
                  </p>
                )}
                {details.cast.length > 0 && (
                  <p>
                    <strong className="text-white">Elenco:</strong>{' '}
                    {details.cast
                      .slice(0, 6)
                      .map((c) => c.name)
                      .join(', ')}
                  </p>
                )}
                {details.licenseNote && (
                  <p className="sm:col-span-2 text-emerald-300/90">
                    <strong>Licença:</strong> {details.licenseNote}
                  </p>
                )}
              </div>

              {/* Onde assistir oficialmente no Brasil + atalho Admin */}
              {(details.watchProviders && details.watchProviders.length > 0) || user?.role === 'admin' ? (
                <div className="pt-3 space-y-3">
                  {details.watchProviders && details.watchProviders.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Onde assistir oficialmente no Brasil
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {details.watchProviders.map((provider) => {
                          const logo = buildImageUrl(provider.logoPath, 'w342');
                          return (
                            <span
                              key={provider.id}
                              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white"
                            >
                              {logo && (
                                <img
                                  src={logo}
                                  alt={provider.name}
                                  className="h-5 w-5 rounded object-cover"
                                  loading="lazy"
                                />
                              )}
                              <span>{provider.name}</span>
                              {provider.tier === 'free' && (
                                <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                  Grátis
                                </span>
                              )}
                            </span>
                          );
                        })}
                        {safeExternalUrl(details.watchProviderLink) && (
                          <a
                            href={safeExternalUrl(details.watchProviderLink)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/50 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/25 transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Onde assistir oficialmente
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {user?.role === 'admin' && (
                    <div>
                      <Link
                        to={`/admin?tab=sources&tmdbId=${tmdbId}&type=${mediaType}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface/80 px-3.5 py-2 text-xs font-semibold text-muted hover:border-primary/50 hover:text-white transition-colors"
                      >
                        <Link2 className="h-3.5 w-3.5 text-primary" />
                        Vincular fonte no Admin
                      </Link>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Elenco Principal */}
      {details.cast.length > 0 && (
        <section className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12 pt-8 pb-2 space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Elenco principal</h2>
          <div className="no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto pb-2">
            {details.cast.slice(0, 12).map((member) => {
              const photo = buildImageUrl(member.profilePath, 'w342');
              const initials = member.name
                .split(' ')
                .slice(0, 2)
                .map((part) => part[0] ?? '')
                .join('')
                .toUpperCase();
              return (
                <div
                  key={member.id}
                  className="w-28 sm:w-32 shrink-0 rounded-2xl border border-border bg-surface p-2.5 text-center space-y-2"
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={member.name}
                      loading="lazy"
                      className="mx-auto h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover object-top border border-white/10"
                    />
                  ) : (
                    <div className="mx-auto flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full border border-white/10 bg-card font-display text-lg font-bold text-muted">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{member.name}</p>
                    <p className="truncate text-[11px] text-muted">{member.character}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Temporadas e Episódios para Séries */}
      {mediaType === 'tv' && details.seasons && details.seasons.length > 0 && (
        <section className="mx-auto max-w-[1920px] px-4 sm:px-6 lg:px-12 py-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-white">Episódios</h2>
            <select
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(Number(e.target.value))}
              aria-label="Selecionar temporada"
              className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-white focus:border-primary focus:outline-none"
            >
              {details.seasons.map((season) => (
                <option key={season.id} value={season.seasonNumber}>
                  {season.name} ({season.episodeCount} ep.)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {episodes.map((ep) => {
              const epProg = progressAll.find(
                (p) =>
                  p.tmdbId === tmdbId &&
                  p.mediaType === 'tv' &&
                  p.seasonNumber === ep.seasonNumber &&
                  p.episodeNumber === ep.episodeNumber
              );
              const available = episodeSourceExists(ep.seasonNumber, ep.episodeNumber);
              const stillUrl = buildImageUrl(ep.stillPath, 'w500');

              return (
                <div
                  key={ep.id}
                  className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-border bg-surface p-3 sm:p-4"
                >
                  <div className="relative sm:w-52 shrink-0 aspect-video overflow-hidden rounded-xl bg-card">
                    {stillUrl && (
                      <img
                        src={stillUrl}
                        alt={ep.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    )}
                    {epProg && epProg.percentWatched > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${Math.min(100, epProg.percentWatched)}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-white">
                        {ep.episodeNumber}. {ep.name}
                      </h3>
                      <span className="text-xs text-muted">{ep.runtime ? `${ep.runtime} min` : ''}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-muted line-clamp-3">{ep.overview}</p>

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {available ? (
                        <Link
                          to={`/assistir/tv/${tmdbId}?s=${ep.seasonNumber}&e=${ep.episodeNumber}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover"
                        >
                          <Play className="h-3.5 w-3.5 fill-white" />
                          {epProg && !epProg.completed && epProg.currentSeconds > 5 ? 'Continuar' : 'Assistir'}
                        </Link>
                      ) : (
                        <span className="rounded-lg border border-border bg-card px-3 py-1.5 text-[11px] text-muted">
                          Fonte indisponível
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          markEpisodeWatchedMutation.mutate({
                            seasonNumber: ep.seasonNumber,
                            episodeNumber: ep.episodeNumber,
                            title: ep.name,
                            watched: !epProg?.completed,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          epProg?.completed
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-border bg-card text-muted hover:text-white'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {epProg?.completed ? 'Assistido' : 'Marcar assistido'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Semelhantes */}
      {details.similar.length > 0 && (
        <ContentCarousel
          title="Conteúdos semelhantes"
          items={filterForProfile(details.similar, activeProfile)}
          playableKeys={playableKeys}
        />
      )}
    </div>
  );
}
