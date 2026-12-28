import { useUIStore } from '@/stores/useUIStore';

interface CineHouseLogoProps {
  compact?: boolean;
  className?: string;
}

export function CineHouseLogo({ compact = false, className = '' }: CineHouseLogoProps) {
  const settings = useUIStore((s) => s.settings);
  const name = settings.platformName || 'CineHouse';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {settings.logoUrl ? (
        <img
          src={settings.logoUrl}
          alt={name}
          className="h-8 w-8 rounded-lg object-cover border border-border"
        />
      ) : (
        <svg
          width="32"
          height="32"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect width="64" height="64" rx="14" fill="#121212" />
          <rect x="2" y="2" width="60" height="60" rx="12" stroke="#292929" strokeWidth="2.5" />
          <path
            d="M16 25L32 13L48 25V47C48 49.2091 46.2091 51 44 51H20C17.7909 51 16 49.2091 16 47V25Z"
            fill="#191919"
            stroke="#E50914"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M27.5 29.5L40 36.5L27.5 43.5V29.5Z" fill="#FF2638" />
        </svg>
      )}
      {!compact && (
        <span className="font-display text-xl font-extrabold tracking-tight text-white">
          {name === 'CineHouse' ? (
            <>
              Cine<span className="text-primary">House</span>
            </>
          ) : (
            name
          )}
        </span>
      )}
    </span>
  );
}
