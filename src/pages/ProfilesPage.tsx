import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogOut, Pencil, Plus } from 'lucide-react';
import { CineHouseLogo } from '@/components/brand/CineHouseLogo';
import { AvatarGraphic } from '@/components/profiles/AvatarGraphic';
import { PinModal } from '@/components/profiles/PinModal';
import { ProfileFormModal } from '@/components/profiles/ProfileFormModal';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import type { Profile } from '@/types/auth';

export function ProfilesPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const profiles = useProfileStore((s) => s.profiles);
  const loadProfiles = useProfileStore((s) => s.loadProfiles);
  const selectProfile = useProfileStore((s) => s.selectProfile);
  const clearActiveProfile = useProfileStore((s) => s.clearActiveProfile);

  const [manageMode, setManageMode] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [pinTarget, setPinTarget] = useState<Profile | null>(null);

  useEffect(() => {
    if (user?.householdId) {
      void loadProfiles(user.householdId);
    }
  }, [user?.householdId, loadProfiles]);

  const handleChoose = async (profile: Profile) => {
    if (manageMode) {
      setEditing(profile);
      setFormOpen(true);
      return;
    }
    if (profile.hasPin) {
      setPinTarget(profile);
      return;
    }
    await selectProfile(profile);
    navigate('/');
  };

  const handleLogout = async () => {
    clearActiveProfile();
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-8 py-5 pt-safe">
        <CineHouseLogo />
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-muted hover:text-white transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10 text-center">
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-2">
          Quem está assistindo?
        </h1>
        <p className="text-sm text-muted mb-10">
          {manageMode
            ? 'Selecione um perfil para editar nome, avatar, modo infantil ou PIN.'
            : 'Cada perfil possui histórico, lista e recomendações próprias.'}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8 max-w-4xl">
          {profiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              onClick={() => void handleChoose(profile)}
              className="group flex flex-col items-center gap-3 focus:outline-none"
            >
              <div className="relative">
                <AvatarGraphic
                  avatarId={profile.avatarId}
                  size="xl"
                  className="transition-transform duration-200 group-hover:scale-105 group-hover:border-white/60 group-focus-visible:border-primary"
                />
                {manageMode && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/60 text-white">
                    <Pencil className="h-7 w-7" />
                  </span>
                )}
                {!manageMode && profile.hasPin && (
                  <span
                    className="absolute -bottom-1 -right-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-primary"
                    title="Protegido por PIN"
                  >
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-sm sm:text-base font-semibold text-muted group-hover:text-white transition-colors">
                  {profile.name}
                </span>
                {profile.isKids && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                    Kids
                  </span>
                )}
              </div>
            </button>
          ))}

          {profiles.length < 8 && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="group flex flex-col items-center gap-3"
            >
              <div className="flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card/40 text-muted transition-all group-hover:border-primary group-hover:text-white">
                <Plus className="h-10 w-10" />
              </div>
              <span className="text-sm sm:text-base font-semibold text-muted group-hover:text-white">
                Adicionar perfil
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setManageMode((m) => !m)}
          className={`mt-12 rounded-xl border px-6 py-2.5 text-sm font-semibold transition-colors ${
            manageMode
              ? 'border-primary bg-primary text-white hover:bg-primary-hover'
              : 'border-border bg-surface text-muted hover:border-white/50 hover:text-white'
          }`}
        >
          {manageMode ? 'Concluir gerenciamento' : 'Gerenciar perfis'}
        </button>
      </main>

      {formOpen && user?.householdId && (
        <ProfileFormModal
          householdId={user.householdId}
          editing={editing}
          onSaved={async () => {
            await loadProfiles(user.householdId);
          }}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}

      {pinTarget && (
        <PinModal
          profile={pinTarget}
          onSuccess={async () => {
            const target = pinTarget;
            setPinTarget(null);
            await selectProfile(target);
            navigate('/');
          }}
          onClose={() => setPinTarget(null)}
        />
      )}
    </div>
  );
}
