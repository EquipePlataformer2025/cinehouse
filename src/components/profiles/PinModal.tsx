import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { profileService } from '@/services/profileService';
import type { Profile } from '@/types/auth';
import { AvatarGraphic } from './AvatarGraphic';

interface PinModalProps {
  profile: Profile;
  onSuccess: () => void;
  onClose: () => void;
}

export function PinModal({ profile, onSuccess, onClose }: PinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setError('Digite os 4 dígitos numéricos do PIN.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await profileService.verifyPin(profile.id, pin);
    setSubmitting(false);
    if (res.valid) {
      onSuccess();
    } else {
      setError(res.error ?? 'PIN incorreto.');
      setPin('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`PIN do perfil ${profile.name}`}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-center shadow-cinema">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-card hover:text-white transition-colors"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-auto mb-3 inline-flex">
          <AvatarGraphic avatarId={profile.avatarId} size="lg" />
        </div>
        <div className="mb-1 flex items-center justify-center gap-1.5 text-white font-bold text-lg">
          <Lock className="h-4 w-4 text-primary" />
          <span>{profile.name}</span>
        </div>
        <p className="text-sm text-muted mb-5">Digite o PIN de 4 dígitos para continuar.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            autoFocus
            aria-label="PIN do perfil"
            className="w-full rounded-xl border border-border bg-card px-4 py-3 text-center font-display text-2xl tracking-[0.6em] text-white placeholder:text-muted/40 focus:border-primary focus:outline-none"
          />
          {error && (
            <p className="text-xs text-red-400" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-border bg-card py-2.5 text-sm font-medium text-white hover:bg-border transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || pin.length !== 4}
              className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Validando...' : 'Desbloquear'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
