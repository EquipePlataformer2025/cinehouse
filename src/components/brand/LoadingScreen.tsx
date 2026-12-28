import { CineHouseLogo } from './CineHouseLogo';

interface LoadingScreenProps {
  label?: string;
}

export function LoadingScreen({ label = 'Preparando sua sessão...' }: LoadingScreenProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex flex-col items-center gap-6">
        <div className="scale-125">
          <CineHouseLogo />
        </div>
        <div className="h-1 w-40 overflow-hidden rounded-full bg-card">
          <div className="h-full w-1/2 animate-[shimmer_1.2s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-primary via-accent to-primary" />
        </div>
        <p className="text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}
