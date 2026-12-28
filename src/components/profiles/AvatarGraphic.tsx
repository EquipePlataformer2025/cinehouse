import {
  Clapperboard,
  Crown,
  Film,
  Gamepad2,
  Heart,
  Music,
  Popcorn,
  Rocket,
  Smile,
  Sparkles,
  Star,
  Cat,
} from 'lucide-react';
import { getAvatarOption } from '@/data/avatars';

const ICON_MAP = {
  clapper: Clapperboard,
  popcorn: Popcorn,
  star: Star,
  sparkles: Sparkles,
  gamepad: Gamepad2,
  cat: Cat,
  rocket: Rocket,
  heart: Heart,
  film: Film,
  crown: Crown,
  music: Music,
  smile: Smile,
};

interface AvatarGraphicProps {
  avatarId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-20 w-20 rounded-2xl',
  xl: 'h-28 w-28 sm:h-32 sm:w-32 rounded-2xl',
};

const ICON_SIZES = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-9 w-9',
  xl: 'h-12 w-12 sm:h-14 sm:w-14',
};

export function AvatarGraphic({ avatarId, size = 'md', className = '' }: AvatarGraphicProps) {
  const option = getAvatarOption(avatarId);
  const Icon = ICON_MAP[option.icon] ?? Clapperboard;

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center border border-white/15 shadow-lg ${SIZE_CLASSES[size]} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${option.primary} 0%, ${option.secondary} 100%)`,
      }}
      aria-hidden="true"
    >
      <Icon className={ICON_SIZES[size]} style={{ color: option.accent }} />
    </div>
  );
}
