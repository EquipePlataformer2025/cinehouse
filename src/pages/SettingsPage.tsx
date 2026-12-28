import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { AvatarGraphic } from '@/components/profiles/AvatarGraphic';
import { ProfileFormModal } from '@/components/profiles/ProfileFormModal';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { authService } from '@/services/authService';
import { progressService } from '@/services/progressService';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { useUIStore } from '@/stores/useUIStore';
import type { PreferredQuality, SubtitleSize } from '@/types/database';

export function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const preferences = useProfileStore((s) => s.preferences);
  const updatePreferences = useProfileStore((s) => s.updatePreferences);
  const clearActiveProfile = useProfileStore((s) => s.clearActiveProfile);
  const loadProfiles = useProfileStore((s) => s.loadProfiles);
  const settings = useUIStore((s) => s.settings);
  const setInstallModalOpen = useUIStore((s) => s.setInstallModalOpen);
  const pushToast = useUIStore((s) => s.pushToast);
  const { isInstalled } = usePWAInstall();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      pushToast('As senhas não coincidem.', 'error');
      return;
    }
    try {
      await authService.updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      pushToast('Senha atualizada com sucesso!', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao alterar senha.', 'error');
    }
  };

  const handlePrefChange = async (patch: Partial<NonNullable<typeof preferences>>) => {
    if (!preferences || !activeProfile) return;
    try {
      await updatePreferences({ ...preferences, ...patch });
      pushToast('Preferências salvas.', 'success');
    } catch {
      pushToast('Não foi possível salvar suas preferências.', 'error');
    }
  };

  const handleClearHistory = async () => {
    if (!activeProfile) return;
    await progressService.clearHistory(activeProfile.id);
    void queryClient.invalidateQueries({ queryKey: ['progress', activeProfile.id] });
    void queryClient.invalidateQueries({ queryKey: ['history', activeProfile.id] });
    void queryClient.invalidateQueries({ queryKey: ['search-history', activeProfile.id] });
    pushToast('Histórico e progresso deste perfil foram limpos.', 'info');
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          pushToast('Verificação concluída. Você está na versão mais recente.', 'success');
        } else {
          pushToast('Service Worker ainda não registrado neste ambiente.', 'info');
        }
      } else {
        pushToast('Este navegador não suporta Service Worker.', 'info');
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleLogout = async () => {
    clearActiveProfile();
    await logout();
    navigate('/login');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-24 pb-20 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">Configurações</h1>
        <p className="mt-1 text-sm text-muted">
          Personalize sua experiência no perfil <strong className="text-white">{activeProfile?.name}</strong>.
        </p>
      </div>

      {/* Perfis e Avatar */}
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AvatarGraphic avatarId={activeProfile?.avatarId ?? 'cinema-red'} size="md" />
            <div>
              <h2 className="text-base font-bold text-white">{activeProfile?.name}</h2>
              <p className="text-xs text-muted">{user?.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-white hover:bg-border"
            >
              Alterar avatar / PIN
            </button>
            <button
              type="button"
              onClick={() => {
                clearActiveProfile();
                navigate('/perfis');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-white hover:bg-border"
            >
              <Users className="h-3.5 w-3.5" />
              Gerenciar perfis
            </button>
          </div>
        </div>
      </section>

      {/* Preferências de reprodução */}
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
        <h2 className="text-base font-bold text-white">Reprodução e legendas</h2>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-white">Reprodução automática do próximo episódio</p>
            <p className="text-xs text-muted">Inicia contagem regressiva ao final de cada episódio.</p>
          </div>
          <input
            type="checkbox"
            checked={preferences?.autoplayNextEpisode ?? true}
            onChange={(e) => void handlePrefChange({ autoplayNextEpisode: e.target.checked })}
            className="h-5 w-5 accent-primary"
          />
        </label>

        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="pref-quality">
              Qualidade preferencial
            </label>
            <select
              id="pref-quality"
              value={preferences?.preferredQuality ?? 'auto'}
              onChange={(e) => void handlePrefChange({ preferredQuality: e.target.value as PreferredQuality })}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-white"
            >
              <option value="auto">Automática</option>
              <option value="2160p">4K (2160p)</option>
              <option value="1080p">Full HD (1080p)</option>
              <option value="720p">HD (720p)</option>
              <option value="480p">Economia de dados (480p)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="pref-audio">
              Idioma de áudio preferido
            </label>
            <select
              id="pref-audio"
              value={preferences?.audioLanguage ?? 'pt-BR'}
              onChange={(e) => void handlePrefChange({ audioLanguage: e.target.value })}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-white"
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en">Inglês (Original)</option>
              <option value="es">Espanhol</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="pref-sub-lang">
              Idioma das legendas
            </label>
            <select
              id="pref-sub-lang"
              value={preferences?.subtitleLanguage ?? 'pt-BR'}
              onChange={(e) => void handlePrefChange({ subtitleLanguage: e.target.value })}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-white"
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en">Inglês</option>
              <option value="off">Desativadas</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="pref-sub-size">
              Tamanho das legendas
            </label>
            <select
              id="pref-sub-size"
              value={preferences?.subtitleSize ?? 'medium'}
              onChange={(e) => void handlePrefChange({ subtitleSize: e.target.value as SubtitleSize })}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-white"
            >
              <option value="small">Pequena</option>
              <option value="medium">Média</option>
              <option value="large">Grande</option>
            </select>
          </div>
        </div>
      </section>

      {/* Segurança e Alteração de Senha */}
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" />
          <h2 className="text-base font-bold text-white">Alterar senha da conta</h2>
        </div>
        <form onSubmit={handlePasswordChange} className="grid sm:grid-cols-3 gap-3">
          <input
            type="password"
            minLength={8}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Nova senha (mín. 8)"
            className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirmar senha"
            className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Atualizar senha
          </button>
        </form>
      </section>

      {/* Histórico e Sessão */}
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
        <h2 className="text-base font-bold text-white">Dados, aplicativo e sessão</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleClearHistory()}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold text-white hover:border-red-500/50 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
            Limpar histórico do perfil
          </button>

          {!isInstalled && (
            <button
              type="button"
              onClick={() => setInstallModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/50 bg-primary/15 px-4 py-2.5 text-xs font-semibold text-white hover:bg-primary/25"
            >
              <Download className="h-4 w-4 text-primary" />
              Instalar {settings.platformName}
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCheckUpdates()}
            disabled={checkingUpdate}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold text-white hover:bg-border"
          >
            <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
            Verificar atualizações
          </button>

          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold text-white hover:border-primary/60"
            >
              <ShieldCheck className="h-4 w-4 text-primary" />
              Painel administrativo
            </Link>
          )}

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/20"
          >
            <LogOut className="h-4 w-4" />
            Sair da conta
          </button>
        </div>
      </section>

      {/* Sobre e Atribuições */}
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-2 text-xs text-muted leading-relaxed">
        <h2 className="text-sm font-bold text-white">Sobre o {settings.platformName}</h2>
        <p>Versão 1.0.0 · Progressive Web App privada para uso exclusivo familiar.</p>
        <p>Este produto utiliza a API do TMDB, mas não é endossado nem certificado pelo TMDB.</p>
        <p>
          Obras de demonstração local licenciadas sob Creative Commons Attribution 3.0 (Blender
          Foundation: Big Buck Bunny, Sintel e Tears of Steel).
        </p>
      </section>

      {avatarModalOpen && user?.householdId && activeProfile && (
        <ProfileFormModal
          householdId={user.householdId}
          editing={activeProfile}
          onSaved={async () => {
            await loadProfiles(user.householdId);
          }}
          onClose={() => setAvatarModalOpen(false)}
        />
      )}
    </div>
  );
}
