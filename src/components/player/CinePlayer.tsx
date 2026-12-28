import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  FastForward,
  Lock,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  Rewind,
  Server,
  SkipForward,
  Subtitles,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { SubtitleSize } from '@/types/database';
import type { VideoSourceRecord } from '@/types/player';
import { formatTimecode } from '@/utils/format';
import { safeExternalUrl } from '@/utils/security';

interface NextEpisodeInfo {
  seasonNumber: number;
  episodeNumber: number;
  title: string;
}

interface CinePlayerProps {
  title: string;
  subtitle?: string;
  sources: VideoSourceRecord[];
  initialTimeSeconds?: number;
  subtitleSize?: SubtitleSize;
  autoplayNextEpisode?: boolean;
  nextEpisode?: NextEpisodeInfo | null;
  onBack: () => void;
  onSaveProgress: (currentSeconds: number, durationSeconds: number, forceCompleted?: boolean) => void;
  onReportError: (source: VideoSourceRecord | null, code: string, message: string) => void;
  onNextEpisode?: () => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function CinePlayer({
  title,
  subtitle,
  sources,
  initialTimeSeconds = 0,
  subtitleSize = 'medium',
  autoplayNextEpisode = true,
  nextEpisode,
  onBack,
  onSaveProgress,
  onReportError,
  onNextEpisode,
}: CinePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);
  const lastSavedSecRef = useRef<number>(initialTimeSeconds);

  const [sourceIndex, setSourceIndex] = useState(0);
  const currentSource = sources[sourceIndex] ?? null;

  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialTimeSeconds);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [controlsLocked, setControlsLocked] = useState(false);
  const [activeSettings, setActiveSettings] = useState<'none' | 'speed' | 'quality' | 'subtitles' | 'server'>('none');
  const [activeSubLang, setActiveSubLang] = useState<string>(
    currentSource?.subtitles.find((s) => s.isDefault)?.lang ?? 'off'
  );
  const [hlsLevels, setHlsLevels] = useState<Array<{ index: number; label: string }>>([]);
  const [hlsCurrentLevel, setHlsCurrentLevel] = useState<number>(-1);
  const [hlsAudioTracks, setHlsAudioTracks] = useState<Array<{ id: number; name: string }>>([]);
  const [hlsAudioTrack, setHlsAudioTrack] = useState<number>(0);
  const [errorState, setErrorState] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [skipFeedback, setSkipFeedback] = useState<'left' | 'right' | null>(null);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const isDirectVideo =
    currentSource?.playbackType === 'mp4' ||
    currentSource?.playbackType === 'hls' ||
    currentSource?.playbackType === 'personal';

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (playing && !controlsLocked && activeSettings === 'none') {
      hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3200);
    }
  }, [playing, controlsLocked, activeSettings]);

  const flushProgress = useCallback(
    (forceCompleted = false) => {
      const video = videoRef.current;
      if (!video || !isDirectVideo) return;
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
      if (dur <= 0) return;
      const cur = Number.isFinite(video.currentTime) ? video.currentTime : currentTime;
      lastSavedSecRef.current = cur;
      onSaveProgress(cur, dur, forceCompleted);
    },
    [currentTime, duration, isDirectVideo, onSaveProgress]
  );

  const flushRef = useRef(flushProgress);
  useEffect(() => {
    flushRef.current = flushProgress;
  }, [flushProgress]);

  // Salva progresso ao fechar aba, ocultar página ou sair/desmontar
  useEffect(() => {
    const onBeforeUnload = () => flushRef.current(false);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushRef.current(false);
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushRef.current(false);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, []);

  // Carrega a fonte selecionada (HLS.js ou MP4 nativo)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !currentSource || !isDirectVideo) return;

    setErrorState(null);
    setBuffering(true);
    setHlsLevels([]);
    setHlsAudioTracks([]);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const sourceUrl = safeExternalUrl(currentSource.url);
    if (!sourceUrl) {
      setErrorState('A URL desta fonte não é segura ou está malformada.');
      setBuffering(false);
      return;
    }

    const isHlsUrl =
      currentSource.playbackType === 'hls' || /\.m3u8(\?|$)/i.test(sourceUrl);

    if (isHlsUrl && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 30,
      });
      hlsRef.current = hls;
      hls.loadSource(sourceUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        setHlsLevels(
          data.levels.map((level, index) => ({
            index,
            label: level.height ? `${level.height}p` : `Nível ${index + 1}`,
          }))
        );
        setBuffering(false);
        if (initialTimeSeconds > 1) {
          video.currentTime = initialTimeSeconds;
        }
      });

      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_evt, data) => {
        setHlsAudioTracks(
          data.audioTracks.map((t, i) => ({
            id: i,
            name: t.name || t.lang || `Faixa ${i + 1}`,
          }))
        );
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          if (retryCount < 3) {
            setRetryCount((c) => c + 1);
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              hls.startLoad();
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            }
          } else {
            const msg = `Erro HLS fatal (${data.details}).`;
            setErrorState(msg);
            setBuffering(false);
            onReportError(currentSource, data.details || 'HLS_ERROR', msg);
          }
        }
      });
    } else {
      video.src = sourceUrl;
      video.load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSource?.id, reloadNonce]);

  // Aplica faixa de legenda WebVTT ativa
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      track.mode = track.language === activeSubLang ? 'showing' : 'disabled';
    }
  }, [activeSubLang, currentSource?.id]);

  // Sincronização automática de progresso a cada 10 segundos durante reprodução
  useEffect(() => {
    if (!playing || !isDirectVideo) return;
    const interval = window.setInterval(() => {
      flushProgress(false);
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [playing, isDirectVideo, flushProgress]);

  // Contagem regressiva para próximo episódio
  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0) {
      setNextCountdown(null);
      onNextEpisode?.();
      return;
    }
    const timer = window.setTimeout(() => setNextCountdown((c) => (c ?? 1) - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [nextCountdown, onNextEpisode]);

  const togglePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !isDirectVideo) return;
    if (video.paused) {
      try {
        await video.play();
        setPlaying(true);
      } catch {
        setErrorState('Toque em Reproduzir para iniciar o vídeo.');
      }
    } else {
      video.pause();
      setPlaying(false);
      flushProgress(false);
    }
    revealControls();
  }, [flushProgress, isDirectVideo, revealControls]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;
      const next = Math.min(Math.max(0, video.currentTime + deltaSeconds), video.duration);
      video.currentTime = next;
      setCurrentTime(next);
      setSkipFeedback(deltaSeconds < 0 ? 'left' : 'right');
      window.setTimeout(() => setSkipFeedback(null), 550);
      revealControls();
    },
    [revealControls]
  );

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
        const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        orientation.lock?.('landscape').catch(() => {});
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignora em dispositivos sem suporte
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // ignora
    }
  }, []);

  // Atalhos de teclado
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isDirectVideo || controlsLocked) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          void togglePlay();
          break;
        case 'arrowleft':
        case 'j':
          e.preventDefault();
          seekBy(-10);
          break;
        case 'arrowright':
        case 'l':
          e.preventDefault();
          seekBy(10);
          break;
        case 'f':
          e.preventDefault();
          void toggleFullscreen();
          break;
        case 'm': {
          e.preventDefault();
          const video = videoRef.current;
          if (video) {
            video.muted = !video.muted;
            setMuted(video.muted);
          }
          break;
        }
        case 'c': {
          const subs = currentSource?.subtitles ?? [];
          if (subs.length > 0) {
            setActiveSubLang((prev) => (prev === 'off' ? subs[0].lang : 'off'));
          }
          break;
        }
        case 'arrowup': {
          e.preventDefault();
          const v = videoRef.current;
          if (v) {
            const nv = Math.min(1, Number((v.volume + 0.1).toFixed(2)));
            v.volume = nv;
            v.muted = false;
            setVolume(nv);
            setMuted(false);
          }
          break;
        }
        case 'arrowdown': {
          e.preventDefault();
          const v = videoRef.current;
          if (v) {
            const nv = Math.max(0, Number((v.volume - 0.1).toFixed(2)));
            v.volume = nv;
            setVolume(nv);
          }
          break;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [controlsLocked, currentSource?.subtitles, isDirectVideo, seekBy, toggleFullscreen, togglePlay]);

  const handleVideoSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (controlsLocked) {
      revealControls();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    const now = Date.now();
    const side = xRatio < 0.35 ? 'left' : xRatio > 0.65 ? 'right' : null;

    if (side && lastTapRef.current && lastTapRef.current.side === side && now - lastTapRef.current.time < 320) {
      seekBy(side === 'left' ? -10 : 10);
      lastTapRef.current = null;
      return;
    }

    if (side) {
      lastTapRef.current = { time: now, side };
    }
    revealControls();
  };

  const progressPercent = useMemo(() => {
    if (duration <= 0) return 0;
    return Math.min(100, (currentTime / duration) * 100);
  }, [currentTime, duration]);

  const handleExit = () => {
    flushProgress(false);
    onBack();
  };

  const handleRetry = () => {
    setErrorState(null);
    setRetryCount(0);
    setReloadNonce((n) => n + 1);
  };

  if (!currentSource) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-black p-6 text-center">
        <AlertTriangle className="h-12 w-12 text-amber-400 mb-4" />
        <h1 className="text-xl font-bold text-white mb-2">Nenhuma fonte disponível</h1>
        <p className="text-sm text-muted max-w-md mb-6">
          Este título ainda não possui um link de reprodução autorizado cadastrado no CineHouse.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </button>
      </div>
    );
  }

  // Player incorporado (Embed confiável) ou link externo oficial
  if (!isDirectVideo) {
    const safeUrl = safeExternalUrl(currentSource.url);
    return (
      <div className="flex min-h-dvh flex-col bg-black text-white">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-surface px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-white hover:bg-card"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>
          <div className="min-w-0 text-center">
            <p className="truncate text-sm font-semibold">{title}</p>
            <p className="truncate text-xs text-muted">{currentSource.serverName}</p>
          </div>
          {sources.length > 1 ? (
            <select
              value={sourceIndex}
              onChange={(e) => setSourceIndex(Number(e.target.value))}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-white"
              aria-label="Selecionar servidor"
            >
              {sources.map((s, i) => (
                <option key={s.id} value={i}>
                  {s.serverName} ({s.quality})
                </option>
              ))}
            </select>
          ) : (
            <span className="w-16" />
          )}
        </header>

        <div className="flex-1 flex flex-col items-center justify-center p-4">
          {currentSource.playbackType === 'embed' && safeUrl ? (
            <div className="w-full max-w-6xl aspect-video overflow-hidden rounded-xl border border-border bg-black">
              <iframe
                src={safeUrl}
                title={title}
                className="h-full w-full border-0"
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                allowFullScreen
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
              />
            </div>
          ) : (
            <div className="max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
              <ExternalLink className="mx-auto h-10 w-10 text-primary mb-4" />
              <h2 className="text-lg font-bold mb-2">Link externo oficial</h2>
              <p className="text-sm text-muted mb-6">
                Esta fonte deve ser aberta diretamente no provedor oficial autorizado.
              </p>
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir no provedor
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-cine-player="true"
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      className="relative flex h-dvh w-full flex-col justify-between overflow-hidden bg-black select-none"
    >
      <video
        ref={videoRef}
        playsInline
        crossOrigin="anonymous"
        preload="metadata"
        className={`absolute inset-0 h-full w-full object-contain bg-black sub-${subtitleSize}`}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setDuration(Number.isFinite(v.duration) ? v.duration : 0);
          setBuffering(false);
          if (initialTimeSeconds > 1 && v.currentTime < 1 && initialTimeSeconds < v.duration) {
            v.currentTime = initialTimeSeconds;
            setCurrentTime(initialTimeSeconds);
          }
          v.playbackRate = playbackRate;
          v.volume = volume;
          for (let i = 0; i < v.textTracks.length; i++) {
            const tr = v.textTracks[i];
            tr.mode = tr.language === activeSubLang ? 'showing' : 'disabled';
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => {
          setBuffering(false);
          setPlaying(true);
          setErrorState(null);
        }}
        onPause={() => {
          setPlaying(false);
        }}
        onEnded={() => {
          setPlaying(false);
          flushProgress(true);
          if (autoplayNextEpisode && nextEpisode && onNextEpisode) {
            setNextCountdown(8);
          }
        }}
        onError={() => {
          if (retryCount < 3) {
            setRetryCount((c) => c + 1);
            window.setTimeout(() => setReloadNonce((n) => n + 1), 800);
          } else {
            const msg = 'Não foi possível reproduzir este vídeo no momento.';
            setErrorState(msg);
            setBuffering(false);
            onReportError(currentSource, 'MEDIA_ELEMENT_ERROR', msg);
          }
        }}
      >
        {currentSource.subtitles.map((track) => (
          <track
            key={track.lang}
            kind="subtitles"
            srcLang={track.lang}
            label={track.label}
            src={track.url}
          />
        ))}
      </video>

      {/* Camada de toque duplo (-10s / +10s) */}
      <div
        className="absolute inset-0 z-10"
        onClick={handleVideoSurfaceClick}
        onDoubleClick={() => void toggleFullscreen()}
        aria-hidden="true"
      />

      {/* Feedback de avanço/recuo */}
      {skipFeedback && (
        <div
          className={`pointer-events-none absolute top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/70 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm ${
            skipFeedback === 'left' ? 'left-8' : 'right-8'
          }`}
        >
          {skipFeedback === 'left' ? '« 10s' : '10s »'}
        </div>
      )}

      {/* Loading */}
      {buffering && !errorState && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/20 border-t-primary" />
        </div>
      )}

      {/* Erro com reconexão */}
      {errorState && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-6 text-center">
          <div className="max-w-md rounded-2xl border border-border bg-surface p-6 space-y-4">
            <AlertTriangle className="mx-auto h-10 w-10 text-red-400" />
            <p className="text-base font-bold text-white">Falha na reprodução</p>
            <p className="text-sm text-muted">{errorState}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                <RefreshCw className="h-4 w-4" />
                Tentar novamente
              </button>
              {sources.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSourceIndex((i) => (i + 1) % sources.length)}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-white hover:bg-border"
                >
                  <Server className="h-4 w-4" />
                  Trocar servidor
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Contagem regressiva de próximo episódio */}
      {nextCountdown !== null && nextEpisode && (
        <div className="absolute bottom-24 right-6 z-30 w-72 rounded-2xl border border-border bg-surface/95 p-4 shadow-cinema backdrop-blur-md">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            Próximo episódio em {nextCountdown}s
          </p>
          <p className="text-sm font-bold text-white truncate">
            T{nextEpisode.seasonNumber} E{nextEpisode.episodeNumber} — {nextEpisode.title}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setNextCountdown(null);
                onNextEpisode?.();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Assistir agora
            </button>
            <button
              type="button"
              onClick={() => setNextCountdown(null)}
              className="rounded-lg border border-border px-3 py-2 text-xs text-muted hover:text-white"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Botão de desbloqueio quando bloqueado no celular */}
      {controlsLocked && (
        <div className="absolute inset-x-0 bottom-8 z-30 flex justify-center">
          <button
            type="button"
            onClick={() => setControlsLocked(false)}
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/80 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm"
          >
            <Unlock className="h-4 w-4 text-primary" />
            Desbloquear controles
          </button>
        </div>
      )}

      {/* Topo do Player */}
      <div
        className={`relative z-20 flex items-center justify-between gap-4 bg-gradient-to-b from-black/85 to-transparent px-4 sm:px-6 py-4 pt-safe transition-opacity duration-200 ${
          controlsVisible && !controlsLocked ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Voltar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm sm:text-lg font-bold text-white">{title}</h1>
            <p className="truncate text-xs text-white/70">
              {subtitle ?? `${currentSource.serverName} · ${currentSource.quality} · ${currentSource.language}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setControlsLocked(true)}
            aria-label="Bloquear controles"
            title="Bloquear controles"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <Lock className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Controles Inferiores */}
      <div
        className={`relative z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-4 sm:px-6 pb-4 pt-10 pb-safe transition-opacity duration-200 ${
          controlsVisible && !controlsLocked ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Menus contextuais */}
        {activeSettings !== 'none' && (
          <div className="mb-3 ml-auto w-60 rounded-xl border border-border bg-surface/95 p-3 shadow-cinema backdrop-blur-md">
            {activeSettings === 'speed' && (
              <div className="space-y-1">
                <p className="px-2 pb-1 text-xs font-semibold text-muted">Velocidade</p>
                {SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      if (videoRef.current) videoRef.current.playbackRate = spd;
                      setPlaybackRate(spd);
                      setActiveSettings('none');
                    }}
                    className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                      playbackRate === spd ? 'bg-primary text-white font-semibold' : 'text-white hover:bg-card'
                    }`}
                  >
                    {spd === 1 ? 'Normal (1x)' : `${spd}x`}
                  </button>
                ))}
              </div>
            )}

            {activeSettings === 'quality' && (
              <div className="space-y-1">
                <p className="px-2 pb-1 text-xs font-semibold text-muted">Qualidade / Áudio</p>
                {hlsLevels.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (hlsRef.current) hlsRef.current.currentLevel = -1;
                        setHlsCurrentLevel(-1);
                        setActiveSettings('none');
                      }}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                        hlsCurrentLevel === -1 ? 'bg-primary text-white font-semibold' : 'text-white hover:bg-card'
                      }`}
                    >
                      Automática
                    </button>
                    {hlsLevels.map((lvl) => (
                      <button
                        key={lvl.index}
                        type="button"
                        onClick={() => {
                          if (hlsRef.current) hlsRef.current.currentLevel = lvl.index;
                          setHlsCurrentLevel(lvl.index);
                          setActiveSettings('none');
                        }}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                          hlsCurrentLevel === lvl.index ? 'bg-primary text-white font-semibold' : 'text-white hover:bg-card'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </>
                ) : (
                  <p className="px-2 py-1 text-xs text-muted">
                    Qualidade fixa desta fonte: <strong className="text-white">{currentSource.quality}</strong>
                  </p>
                )}

                {hlsAudioTracks.length > 1 && (
                  <div className="mt-2 border-t border-border pt-2 space-y-1">
                    <p className="px-2 text-xs font-semibold text-muted">Áudio</p>
                    {hlsAudioTracks.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => {
                          if (hlsRef.current) hlsRef.current.audioTrack = tr.id;
                          setHlsAudioTrack(tr.id);
                          setActiveSettings('none');
                        }}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                          hlsAudioTrack === tr.id ? 'bg-primary text-white font-semibold' : 'text-white hover:bg-card'
                        }`}
                      >
                        {tr.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSettings === 'subtitles' && (
              <div className="space-y-1">
                <p className="px-2 pb-1 text-xs font-semibold text-muted">Legendas</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubLang('off');
                    setActiveSettings('none');
                  }}
                  className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                    activeSubLang === 'off' ? 'bg-primary text-white font-semibold' : 'text-white hover:bg-card'
                  }`}
                >
                  Desativadas
                </button>
                {currentSource.subtitles.map((sub) => (
                  <button
                    key={sub.lang}
                    type="button"
                    onClick={() => {
                      setActiveSubLang(sub.lang);
                      setActiveSettings('none');
                    }}
                    className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                      activeSubLang === sub.lang ? 'bg-primary text-white font-semibold' : 'text-white hover:bg-card'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}

            {activeSettings === 'server' && (
              <div className="space-y-1">
                <p className="px-2 pb-1 text-xs font-semibold text-muted">Servidores disponíveis</p>
                {sources.map((src, idx) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => {
                      flushProgress(false);
                      setSourceIndex(idx);
                      setActiveSettings('none');
                    }}
                    className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                      idx === sourceIndex ? 'bg-primary text-white font-semibold' : 'text-white hover:bg-card'
                    }`}
                  >
                    {src.serverName} · {src.quality} ({src.language})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Barra de Progresso */}
        <div className="mb-3 flex items-center gap-3">
          <span className="w-12 text-right text-xs font-medium tabular-nums text-white/90">
            {formatTimecode(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={Math.min(currentTime, duration || 100)}
            onChange={(e) => {
              const target = Number(e.target.value);
              if (videoRef.current) videoRef.current.currentTime = target;
              setCurrentTime(target);
            }}
            aria-label="Barra de progresso do vídeo"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-primary"
            style={{
              background: `linear-gradient(to right, #E50914 0%, #E50914 ${progressPercent}%, rgba(255,255,255,0.22) ${progressPercent}%, rgba(255,255,255,0.22) 100%)`,
            }}
          />
          <span className="w-12 text-xs font-medium tabular-nums text-white/75">
            {formatTimecode(duration)}
          </span>
        </div>

        {/* Linha principal de controles */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={playing ? 'Pausar' : 'Reproduzir'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-hover transition-colors"
            >
              {playing ? <Pause className="h-5 w-5 fill-white" /> : <Play className="h-5 w-5 fill-white ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => seekBy(-10)}
              aria-label="Voltar 10 segundos"
              title="Voltar 10s"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15"
            >
              <Rewind className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => seekBy(10)}
              aria-label="Avançar 10 segundos"
              title="Avançar 10s"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15"
            >
              <FastForward className="h-4 w-4" />
            </button>

            <div className="hidden sm:flex items-center gap-1.5 ml-1">
              <button
                type="button"
                onClick={() => {
                  const v = videoRef.current;
                  if (v) {
                    v.muted = !v.muted;
                    setMuted(v.muted);
                  }
                }}
                aria-label={muted ? 'Ativar som' : 'Silenciar'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15"
              >
                {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const nv = Number(e.target.value);
                  if (videoRef.current) {
                    videoRef.current.volume = nv;
                    videoRef.current.muted = nv === 0;
                  }
                  setVolume(nv);
                  setMuted(nv === 0);
                }}
                aria-label="Volume"
                className="w-20 accent-primary"
              />
            </div>

            {nextEpisode && onNextEpisode && (
              <button
                type="button"
                onClick={() => {
                  flushProgress(true);
                  onNextEpisode();
                }}
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Próximo ep.</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {sources.length > 1 && (
              <button
                type="button"
                onClick={() => setActiveSettings((s) => (s === 'server' ? 'none' : 'server'))}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
                title="Trocar servidor"
              >
                <Server className="h-4 w-4" />
                <span className="hidden md:inline">Servidor</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveSettings((s) => (s === 'subtitles' ? 'none' : 'subtitles'))}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
              aria-label="Legendas"
              title="Legendas"
            >
              <Subtitles className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSettings((s) => (s === 'quality' ? 'none' : 'quality'))}
              className="rounded-lg px-2 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
              aria-label="Qualidade"
              title="Qualidade e áudio"
            >
              {currentSource.quality}
            </button>

            <button
              type="button"
              onClick={() => setActiveSettings((s) => (s === 'speed' ? 'none' : 'speed'))}
              className="rounded-lg px-2 py-1.5 text-xs font-semibold text-white hover:bg-white/15 tabular-nums"
              aria-label="Velocidade de reprodução"
              title="Velocidade"
            >
              {playbackRate}x
            </button>

            {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
              <button
                type="button"
                onClick={() => void togglePiP()}
                aria-label="Picture-in-Picture"
                title="Picture-in-Picture"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15"
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              title="Tela cheia"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15"
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
