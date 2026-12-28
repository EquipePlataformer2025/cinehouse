import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { AVATAR_OPTIONS } from '@/data/avatars';
import { profileService } from '@/services/profileService';
import type { Profile } from '@/types/auth';
import type { MaturityRating } from '@/types/database';
import { AvatarGraphic } from './AvatarGraphic';

interface ProfileFormModalProps {
  householdId: string;
  editing?: Profile | null;
  onSaved: () => Promise<void>;
  onClose: () => void;
}

export function ProfileFormModal({ householdId, editing, onSaved, onClose }: ProfileFormModalProps) {
  const [name, setName] = useState(editing?.name ?? '');
  const [avatarId, setAvatarId] = useState(editing?.avatarId ?? AVATAR_OPTIONS[0].id);
  const [isKids, setIsKids] = useState(editing?.isKids ?? false);
  const [maturityLimit, setMaturityLimit] = useState<MaturityRating>(editing?.maturityLimit ?? '18');
  const [pin, setPin] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await profileService.updateProfile({
          profileId: editing.id,
          name,
          avatarId,
          isKids,
          maturityLimit: isKids ? '10' : maturityLimit,
        });
        if (pin) {
          await profileService.setPin(editing.id, editing.hasPin ? currentPin : null, pin);
        }
      } else {
        await profileService.createProfile({
          householdId,
          name,
          avatarId,
          isKids,
          maturityLimit: isKids ? '10' : maturityLimit,
          pin: pin || undefined,
        });
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await profileService.deleteProfile(editing.id);
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir o perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePin = async () => {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await profileService.setPin(editing.id, currentPin, '');
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Informe o PIN atual corretamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={editing ? 'Editar perfil' : 'Novo perfil'}
    >
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-cinema my-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-white">
            {editing ? 'Editar perfil' : 'Criar novo perfil'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-card hover:text-white transition-colors"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="flex items-center gap-4">
            <AvatarGraphic avatarId={avatarId} size="lg" />
            <div className="flex-1">
              <label className="block text-xs font-medium text-muted mb-1.5" htmlFor="profile-name">
                Nome do perfil
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={32}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Ana, Sala, Crianças"
                className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white placeholder:text-muted/50 focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-muted mb-2">Escolha um avatar</p>
            <div className="grid grid-cols-6 gap-2.5">
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAvatarId(opt.id)}
                  className={`flex flex-col items-center rounded-xl p-1 border transition-all ${
                    avatarId === opt.id
                      ? 'border-primary bg-primary/10 scale-105'
                      : 'border-transparent hover:border-border'
                  }`}
                  title={opt.label}
                  aria-label={`Avatar ${opt.label}`}
                >
                  <AvatarGraphic avatarId={opt.id} size="md" />
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isKids}
                onChange={(e) => setIsKids(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <div>
                <p className="text-sm font-medium text-white">Perfil infantil</p>
                <p className="text-xs text-muted">Filtra títulos até 10 anos</p>
              </div>
            </label>

            <div>
              <label className="block text-xs font-medium text-muted mb-1.5" htmlFor="profile-maturity">
                Limite de classificação
              </label>
              <select
                id="profile-maturity"
                disabled={isKids}
                value={isKids ? '10' : maturityLimit}
                onChange={(e) => setMaturityLimit(e.target.value as MaturityRating)}
                className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white disabled:opacity-50 focus:border-primary focus:outline-none"
              >
                <option value="L">Livre (L)</option>
                <option value="10">Até 10 anos</option>
                <option value="12">Até 12 anos</option>
                <option value="14">Até 14 anos</option>
                <option value="16">Até 16 anos</option>
                <option value="18">Sem restrição (18+)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card/60 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              PIN opcional (4 dígitos)
            </p>
            {editing?.hasPin && (
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="PIN atual (para alterar ou remover)"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
              />
            )}
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={editing?.hasPin ? 'Novo PIN (4 dígitos)' : 'Definir PIN (opcional)'}
                className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
              />
              {editing?.hasPin && (
                <button
                  type="button"
                  onClick={handleRemovePin}
                  disabled={saving || currentPin.length !== 4}
                  className="rounded-lg border border-border px-3 py-2 text-xs text-muted hover:text-white disabled:opacity-40"
                >
                  Remover PIN
                </button>
              )}
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {editing ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 px-3.5 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                Excluir
              </button>
            ) : (
              <span />
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-white hover:bg-border transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
              >
                {saving ? 'Salvando...' : 'Salvar perfil'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
