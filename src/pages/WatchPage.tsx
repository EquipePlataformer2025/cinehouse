import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CinePlayer } from '@/components/player/CinePlayer';
import { LoadingScreen } from '@/components/brand/LoadingScreen';
import { progressService } from '@/services/progressService';
import { tmdbService } from '@/services/tmdbService';
import { videoSourceService } from '@/services/videoSourceService';
import { useProfileStore } from '@/stores/useProfileStore';
import type { MediaType } from '@/types/database';
import type { VideoSourceRecord } from '@/types/player';
import { formatTimecode } from '@/utils/format';

export function WatchPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const mediaType: MediaType = type === 'tv' ? 'tv' : 'movie';
  const tmdbId = Number(id);
  const season = mediaType === 'tv' ? Number(searchParams.get('s') || 1) : 0;
  const episode = mediaType === 'tv' ? Number(searchParams.get('e') || 1) : 0;

  const activeProfile = useProfileStore((s) => s.activeProfile);
  const preferences = useProfileStore((s) => s.preferences);
  const profileId = activeProfile?.id ?? '';

  const [resumeDecided, setResumeDecided] = useState(false);
  const [initialTime, setInitialTime] = useState(0);

  const { data: details, isLoading: loadingDetails } = useQuery({
    queryKey: ['details', mediaType, tmdbId],
    queryFn: ({ signal }) => tmdbService.getDetails(mediaType, tmdbId, signal),
    enabled: Number.isFinite(tmdbId) && tmdbId > 0,
  });

  const { data: sources = [], isLoading: loadingSources } = useQuery({
    queryKey: ['watch-sources', mediaType, tmdbId, season, episode],
    queryFn: () =>
      videoSourceService.findSources(
        tmdbId,
        mediaType,
        mediaType === 'tv' ? season : null,
        mediaType === 'tv' ? episode : null
      ),
    enabled: Number.isFinite(tmdbId) && tmdbId > 0,
  });

  const { data: savedProgress, isLoading: loadingProgress } = useQuery({
    queryKey: ['item-progress', profileId, mediaType, tmdbId, season, episode],
    queryFn: () => progressService.getItemProgress(profileId, tmdbId, mediaType, season, episode),
    enabled: Boolean(profileId) && Number.isFinite(tmdbId) && tmdbId > 0,
  });

  const { data: seasonEpisodes = [] } = useQuery({
    queryKey: ['episodes', tmdbId, season],
    queryFn: ({ signal }) => tmdbService.getSeasonEpisodes(tmdbId, season, signal),
    enabled: mediaType === 'tv' && season > 0,
  });

  const { data: allTvSources = [] } = useQuery({
    queryKey: ['sources', 'tv', tmdbId],
    queryFn: () => videoSourceService.findSources(tmdbId, 'tv'),
    enabled: mediaType === 'tv' && tmdbId > 0,
  });

  useEffect(() => {
    setResumeDecided(false);
    setInitialTime(0);
  }, [mediaType, tmdbId, season, episode]);

  const shouldAskResume =
    !resumeDecided &&
    Boolean(savedProgress) &&
    !savedProgress!.completed &&
    savedProgress!.currentSeconds >= 3 &&
    savedProgress!.percentWatched < 90;

  const currentEpisodeObj = seasonEpisodes.find((e) => e.episodeNumber === episode);
  const nextEpisodeObj = seasonEpisodes.find(
    (e) =>
      e.episodeNumber === episode + 1 &&
      allTvSources.some((s) => s.seasonNumber === season && s.episodeNumber === e.episodeNumber)
  );

  const handleSaveProgress = useCallback(
    (currentSeconds: number, durationSeconds: number, forceCompleted = false) => {
      if (!profileId || !details) return;
      void progressService
        .saveProgress({
          profileId,
          tmdbId,
          mediaType,
          seasonNumber: mediaType === 'tv' ? season : 0,
          episodeNumber: mediaType === 'tv' ? episode : 0,
          title: details.title,
          episodeTitle: currentEpisodeObj?.name ?? null,
          posterPath: details.posterPath,
          backdropPath: details.backdropPath,
          currentSeconds,
          durationSeconds,
          genreIds: details.genreIds,
          forceCompleted,
        })
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ['progress', profileId] });
          void queryClient.invalidateQueries({ queryKey: ['item-progress', profileId, mediaType, tmdbId, season, episode] });
        });
    },
    [profileId, details, tmdbId, mediaType, season, episode, currentEpisodeObj?.name, queryClient]
  );

  const handleReportError = useCallback(
    (source: VideoSourceRecord | null, code: string, message: string) => {
      void videoSourceService.reportError({
        sourceId: source?.id ?? null,
        profileId: profileId || null,
        tmdbId,
        mediaType,
        errorCode: code,
        errorMessage: message,
      });
    },
    [profileId, tmdbId, mediaType]
  );

  if (loadingDetails || loadingSources || loadingProgress) {
    return <LoadingScreen label="Carregando reprodutor..." />;
  }

  // Modal "Continuar de onde parou?"
  if (shouldAskResume && savedProgress) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background p-4">
        <div
          className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-cinema space-y-5"
          role="dialog"
          aria-modal="true"
          aria-label="Continuar de onde parou?"
        >
          <h1 className="font-display text-2xl font-bold text-white">
            Continuar de onde parou?
          </h1>
          <p className="text-sm text-muted">
            Você parou em <strong className="text-white">{formatTimecode(savedProgress.currentSeconds)}</strong>{' '}
            ({Math.round(savedProgress.percentWatched)}% assistido) de{' '}
            <strong className="text-white">{details?.title}</strong>.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                setInitialTime(savedProgress.currentSeconds);
                setResumeDecided(true);
              }}
              className="flex-1 rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary-hover"
            >
              Continuar de {formatTimecode(savedProgress.currentSeconds)}
            </button>
            <button
              type="button"
              onClick={() => {
                setInitialTime(0);
                setResumeDecided(true);
              }}
              className="flex-1 rounded-xl border border-border bg-card py-3 text-sm font-semibold text-white hover:bg-border"
            >
              Assistir do início
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <CinePlayer
      key={`${mediaType}:${tmdbId}:${season}:${episode}:${initialTime}`}
      title={details?.title ?? 'Reprodução'}
      subtitle={
        mediaType === 'tv'
          ? `Temporada ${season} · Episódio ${episode}${currentEpisodeObj ? ` — ${currentEpisodeObj.name}` : ''}`
          : undefined
      }
      sources={sources}
      initialTimeSeconds={initialTime}
      subtitleSize={preferences?.subtitleSize ?? 'medium'}
      autoplayNextEpisode={preferences?.autoplayNextEpisode ?? true}
      nextEpisode={
        nextEpisodeObj
          ? {
              seasonNumber: season,
              episodeNumber: nextEpisodeObj.episodeNumber,
              title: nextEpisodeObj.name,
            }
          : null
      }
      onBack={() => navigate(`/detalhes/${mediaType}/${tmdbId}`)}
      onSaveProgress={handleSaveProgress}
      onReportError={handleReportError}
      onNextEpisode={
        nextEpisodeObj
          ? () => setSearchParams({ s: String(season), e: String(nextEpisodeObj.episodeNumber) })
          : undefined
      }
    />
  );
}
