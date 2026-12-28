import type { MediaType, PlaybackType, SourceStatus } from './database';

export interface SubtitleTrack {
  lang: string;
  label: string;
  url: string;
  isDefault?: boolean;
}

export interface VideoSourceRecord {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  seasonNumber: number | null;
  episodeNumber: number | null;
  title?: string | null;
  url: string;
  playbackType: PlaybackType;
  language: string;
  quality: string;
  serverName: string;
  subtitles: SubtitleTrack[];
  status: SourceStatus;
  priority: number;
  licenseNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlaybackErrorRecord {
  id: string;
  sourceId: string | null;
  profileId: string | null;
  tmdbId: number;
  mediaType: MediaType;
  errorCode: string;
  errorMessage: string;
  resolved: boolean;
  createdAt: string;
}

export interface SourceImportPreviewRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  data?: Omit<VideoSourceRecord, 'id' | 'createdAt' | 'updatedAt'>;
}
