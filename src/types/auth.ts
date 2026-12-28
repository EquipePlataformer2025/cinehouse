import type { MaturityRating, PreferredQuality, SubtitleSize, UserRole } from './database';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  householdId: string;
  householdName: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface Profile {
  id: string;
  householdId: string;
  name: string;
  avatarId: string;
  isKids: boolean;
  maturityLimit: MaturityRating;
  hasPin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  profileId: string;
  autoplayNextEpisode: boolean;
  preferredQuality: PreferredQuality;
  audioLanguage: string;
  subtitleLanguage: string;
  subtitleSize: SubtitleSize;
}

export interface HouseholdMemberRecord {
  id: string;
  householdId: string;
  userId: string;
  email: string;
  memberRole: 'owner' | 'member';
  platformRole: UserRole;
  status: 'active' | 'revoked';
  joinedAt: string;
}

export interface InvitationRecord {
  id: string;
  householdId: string;
  email: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expiresAt: string;
  createdAt: string;
  inviteUrl?: string;
}

export interface PlatformSettings {
  platformName: string;
  logoUrl: string | null;
  trustedEmbedDomains: string[];
  updatedAt: string;
}
