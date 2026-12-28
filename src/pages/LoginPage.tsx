import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldAlert, X } from 'lucide-react';
import { CineHouseLogo } from '@/components/brand/CineHouseLogo';
import { envConfig } from '@/config/env';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUIStore } from '@/stores/useUIStore';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const pushToast = useUIStore((s) => s.pushToast);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [householdName, setHouseholdName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/perfis';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setInfoMsg(null);
    try {
      if (mode === 'signup') {
        const res = await register(email, password, householdName || 'Minha Família');
        if (res.needsEmailConfirmation) {
          setInfoMsg('Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.');
          setMode('login');
          return;
        }
        pushToast('Conta criada com sucesso!', 'success');
        navigate('/perfis', { replace: true });
        return;
      }
      await login(email, password, rememberMe);
      pushToast('Sessão iniciada com sucesso.', 'success');
      navigate(redirectTo === '/login' ? '/perfis' : '/perfis', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir a solicitação.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    setResetMessage(null);
    try {
      const msg = await authService.requestPasswordReset(resetEmail || email);
      setResetMessage(msg);
    } catch (err) {
      setResetMessage(err instanceof Error ? err.message : 'Erro ao solicitar recuperação.');
    } finally {
      setResetLoading(false);
    }
  };

  const fillDemo = (role: 'admin' | 'member') => {
    setEmail(role === 'admin' ? 'admin@cinehouse.local' : 'familia@cinehouse.local');
    setPassword(role === 'admin' ? 'CineHouse2026!' : 'Familia2026!');
    setError(null);
  };

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-background flex items-center justify-center p-4 sm:p-6">
      {/* Fundo cinematográfico */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 20% 15%, rgba(229,9,20,0.22) 0%, rgba(9,9,9,0) 45%), radial-gradient(circle at 80% 85%, rgba(255,38,56,0.12) 0%, rgba(9,9,9,0) 45%), linear-gradient(180deg, #090909 0%, #120809 50%, #090909 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
        aria-hidden="true"
      />

      <main className="relative z-10 w-full max-w-md rounded-3xl border border-border bg-surface/90 p-6 sm:p-8 shadow-cinema backdrop-blur-xl">
        <div className="mb-7 flex flex-col items-center text-center">
          <CineHouseLogo className="scale-110 mb-4" />
          <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">
            Bem-vindo de volta
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Plataforma privada de cinema e séries para a família.
          </p>
        </div>

        {envConfig.isDemoMode && (
          <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Modo Demonstração Local ativo
            </div>
            <p className="text-amber-200/85 leading-relaxed">
              As credenciais Supabase ainda não foram configuradas. Você pode testar com as contas locais:
            </p>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500/25"
              >
                Preencher Admin
              </button>
              <button
                type="button"
                onClick={() => fillDemo('member')}
                className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500/20"
              >
                Preencher Familiar
              </button>
            </div>
          </div>
        )}

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-card p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfoMsg(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-primary text-white' : 'text-muted hover:text-white'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
              setInfoMsg(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'signup' ? 'bg-primary text-white' : 'text-muted hover:text-white'
            }`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="signup-household" className="mb-1.5 block text-xs font-medium text-muted">
                Nome da sua família ou perfil
              </label>
              <input
                id="signup-household"
                type="text"
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                placeholder="Ex.: Família Silva"
                className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-white placeholder:text-muted/50 focus:border-primary focus:outline-none"
              />
            </div>
          )}
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-muted">
              E-mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full rounded-xl border border-border bg-card pl-10 pr-4 py-3 text-sm text-white placeholder:text-muted/50 focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-muted">
              Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
                className="w-full rounded-xl border border-border bg-card pl-10 pr-11 py-3 text-sm text-white placeholder:text-muted/50 focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              Manter conectado
            </label>

            <button
              type="button"
              onClick={() => {
                setResetEmail(email);
                setResetMessage(null);
                setResetOpen(true);
              }}
              className="font-medium text-white/85 hover:text-primary transition-colors"
            >
              Esqueci minha senha
            </button>
          </div>

          {infoMsg && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300"
            >
              {infoMsg}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white shadow-glow hover:bg-primary-hover disabled:opacity-60 transition-all"
          >
            {submitting
              ? mode === 'signup'
                ? 'Criando conta...'
                : 'Entrando...'
              : mode === 'signup'
                ? 'Criar conta'
                : 'Entrar'}
          </button>
        </form>

        <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted space-y-1.5">
          <p>O acesso é privado e exclusivo para familiares convidados.</p>
          <Link to="/convite" className="inline-flex items-center gap-1.5 font-medium text-white hover:text-primary">
            <KeyRound className="h-3.5 w-3.5" />
            Tenho um link de convite
          </Link>
        </div>
      </main>

      {/* Modal de Recuperação de Senha */}
      {resetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Recuperar senha"
        >
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-cinema">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Recuperar senha</h2>
              <button
                type="button"
                onClick={() => setResetOpen(false)}
                aria-label="Fechar"
                className="rounded-lg p-1 text-muted hover:bg-card hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs text-muted leading-relaxed">
              Informe o e-mail cadastrado pelo administrador para receber o link de redefinição.
            </p>
            <form onSubmit={handleResetPassword} className="space-y-3">
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white focus:border-primary focus:outline-none"
              />
              {resetMessage && (
                <p className="rounded-lg border border-border bg-card p-2.5 text-xs text-white/90" role="status">
                  {resetMessage}
                </p>
              )}
              <button
                type="submit"
                disabled={resetLoading}
                className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {resetLoading ? 'Enviando...' : 'Enviar instruções'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
