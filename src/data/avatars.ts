export interface AvatarOption {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  icon: 'clapper' | 'popcorn' | 'star' | 'sparkles' | 'gamepad' | 'cat' | 'rocket' | 'heart' | 'film' | 'crown' | 'music' | 'smile';
  kidsFriendly?: boolean;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'cinema-red', label: 'Estreia', primary: '#E50914', secondary: '#52050A', accent: '#FF8A80', icon: 'clapper' },
  { id: 'noir-slate', label: 'Noir', primary: '#52525B', secondary: '#18181B', accent: '#F4F4F5', icon: 'film' },
  { id: 'popcorn-gold', label: 'Pipoca', primary: '#D97706', secondary: '#451A03', accent: '#FDE68A', icon: 'popcorn' },
  { id: 'royal-amber', label: 'Clássico', primary: '#B45309', secondary: '#2E1005', accent: '#FCD34D', icon: 'crown' },
  { id: 'midnight-blue', label: 'Sci-Fi', primary: '#2563EB', secondary: '#0F172A', accent: '#93C5FD', icon: 'rocket', kidsFriendly: true },
  { id: 'emerald-doc', label: 'Natureza', primary: '#059669', secondary: '#022C22', accent: '#6EE7B7', icon: 'sparkles', kidsFriendly: true },
  { id: 'rose-drama', label: 'Romance', primary: '#E11D48', secondary: '#4C0519', accent: '#FDA4AF', icon: 'heart' },
  { id: 'violet-music', label: 'Musical', primary: '#7C3AED', secondary: '#2E1065', accent: '#C4B5FD', icon: 'music', kidsFriendly: true },
  { id: 'kids-sunny', label: 'Kids Sol', primary: '#F59E0B', secondary: '#78350F', accent: '#FEF08A', icon: 'smile', kidsFriendly: true },
  { id: 'kids-cat', label: 'Kids Gato', primary: '#0EA5E9', secondary: '#082F49', accent: '#BAE6FD', icon: 'cat', kidsFriendly: true },
  { id: 'kids-star', label: 'Kids Estrela', primary: '#EC4899', secondary: '#500724', accent: '#FBCFE8', icon: 'star', kidsFriendly: true },
  { id: 'kids-gamer', label: 'Aventura', primary: '#10B981', secondary: '#064E3B', accent: '#A7F3D0', icon: 'gamepad', kidsFriendly: true },
];

export function getAvatarOption(id: string): AvatarOption {
  return AVATAR_OPTIONS.find((item) => item.id === id) ?? AVATAR_OPTIONS[0];
}
