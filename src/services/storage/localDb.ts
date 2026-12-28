import { AUTHORIZED_CATALOG_DETAILS, AUTHORIZED_INITIAL_SOURCES } from '@/data/authorizedCatalog';
import type {
  AuthUser,
  HouseholdMemberRecord,
  InvitationRecord,
  PlatformSettings,
  Profile,
  UserPreferences,
} from '@/types/auth';
import type {
  ContentRatingRecord,
  FavoriteRecord,
  FeaturedContentRecord,
  WatchHistoryRecord,
  WatchProgressRecord,
} from '@/types/catalog';
import type { PlaybackErrorRecord, VideoSourceRecord } from '@/types/player';
import { sha256Hex } from '@/utils/security';

const STORAGE_KEY = 'cinehouse_demo_db_v1';

export interface DemoAccountRecord extends AuthUser {
  passwordHash: string;
}

export interface DemoProfilePinRecord {
  profileId: string;
  pinHash: string;
  failedAttempts: number;
  lockedUntil: string | null;
}

export interface DemoInvitationRecord extends InvitationRecord {
  tokenHash: string;
}

export interface DemoSearchHistoryItem {
  id: string;
  profileId: string;
  query: string;
  searchedAt: string;
}

export interface DemoDatabase {
  users: DemoAccountRecord[];
  members: HouseholdMemberRecord[];
  profiles: Profile[];
  profilePins: DemoProfilePinRecord[];
  invitations: DemoInvitationRecord[];
  favorites: FavoriteRecord[];
  watchProgress: WatchProgressRecord[];
  watchHistory: WatchHistoryRecord[];
  videoSources: VideoSourceRecord[];
  featuredContent: FeaturedContentRecord[];
  searchHistory: DemoSearchHistoryItem[];
  preferences: UserPreferences[];
  ratings: ContentRatingRecord[];
  playbackErrors: PlaybackErrorRecord[];
  settings: PlatformSettings;
}

export function createId(prefix = 'ch'): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function hashSyncFallback(value: string): Promise<string> {
  return sha256Hex(`cinehouse-demo:${value}`);
}

function buildDefaultDb(): DemoDatabase {
  const now = new Date().toISOString();
  const householdId = 'demo-household-family';
  const adminId = 'demo-user-admin';
  const memberId = 'demo-user-member';

  return {
    users: [
      {
        id: adminId,
        email: 'admin@cinehouse.local',
        role: 'admin',
        householdId,
        householdName: 'Família Demo',
        createdAt: now,
        isDemo: true,
        // Hash SHA-256 pré-computado em build/runtime via inicialização async (resetado se precisar)
        passwordHash: '',
      },
      {
        id: memberId,
        email: 'familia@cinehouse.local',
        role: 'member',
        householdId,
        householdName: 'Família Demo',
        createdAt: now,
        isDemo: true,
        passwordHash: '',
      },
    ],
    members: [
      {
        id: 'mem-admin',
        householdId,
        userId: adminId,
        email: 'admin@cinehouse.local',
        memberRole: 'owner',
        platformRole: 'admin',
        status: 'active',
        joinedAt: now,
      },
      {
        id: 'mem-member',
        householdId,
        userId: memberId,
        email: 'familia@cinehouse.local',
        memberRole: 'member',
        platformRole: 'member',
        status: 'active',
        joinedAt: now,
      },
    ],
    profiles: [
      {
        id: 'demo-profile-admin',
        householdId,
        name: 'Pedro',
        avatarId: 'cinema-red',
        isKids: false,
        maturityLimit: '18',
        hasPin: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'demo-profile-kids',
        householdId,
        name: 'Kids',
        avatarId: 'kids-sunny',
        isKids: true,
        maturityLimit: '10',
        hasPin: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
    profilePins: [],
    invitations: [],
    favorites: [],
    watchProgress: [],
    watchHistory: [],
    videoSources: AUTHORIZED_INITIAL_SOURCES.map((source, idx) => ({
      ...source,
      id: `seed-src-${idx + 1}`,
      createdAt: now,
      updatedAt: now,
    })),
    featuredContent: AUTHORIZED_CATALOG_DETAILS.filter((d) => d.isCatalogHighlight).map(
      (d, idx) => ({
        id: `feat-${d.id}`,
        tmdbId: d.id,
        mediaType: d.mediaType,
        title: d.title,
        overview: d.overview,
        backdropPath: d.backdropPath,
        posterPath: d.posterPath,
        releaseYear: d.releaseYear,
        sortOrder: idx + 1,
        active: true,
      })
    ),
    searchHistory: [],
    preferences: [
      {
        profileId: 'demo-profile-admin',
        autoplayNextEpisode: true,
        preferredQuality: 'auto',
        audioLanguage: 'pt-BR',
        subtitleLanguage: 'pt-BR',
        subtitleSize: 'medium',
      },
      {
        profileId: 'demo-profile-kids',
        autoplayNextEpisode: true,
        preferredQuality: 'auto',
        audioLanguage: 'pt-BR',
        subtitleLanguage: 'pt-BR',
        subtitleSize: 'large',
      },
    ],
    ratings: [],
    playbackErrors: [],
    settings: {
      platformName: 'CineHouse',
      logoUrl: null,
      trustedEmbedDomains: [
        'youtube-nocookie.com',
        'www.youtube-nocookie.com',
        'player.vimeo.com',
        'iframe.mediadelivery.net',
      ],
      updatedAt: now,
    },
  };
}

let memoryCache: DemoDatabase | null = null;

export function readDemoDb(): DemoDatabase {
  if (memoryCache) return memoryCache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDatabase;
      if (parsed && Array.isArray(parsed.profiles) && Array.isArray(parsed.videoSources)) {
        memoryCache = parsed;
        return parsed;
      }
    }
  } catch {
    // fallback para default
  }
  const db = buildDefaultDb();
  memoryCache = db;
  writeDemoDb(db);
  return db;
}

export function writeDemoDb(db: DemoDatabase): void {
  memoryCache = db;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignora quota
  }
}

export async function ensureDemoPasswordHashes(): Promise<DemoDatabase> {
  const db = readDemoDb();
  let changed = false;
  for (const user of db.users) {
    if (!user.passwordHash) {
      user.passwordHash = await hashSyncFallback(
        user.role === 'admin' ? 'CineHouse2026!' : 'Familia2026!'
      );
      changed = true;
    }
  }
  if (changed) writeDemoDb(db);
  return db;
}

export async function hashDemoSecret(value: string): Promise<string> {
  return hashSyncFallback(value);
}

export function resetDemoDbForTests(): void {
  memoryCache = null;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignora
  }
}
