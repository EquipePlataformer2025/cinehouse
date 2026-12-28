import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { CineHouseLogo } from '@/components/brand/CineHouseLogo';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUIStore } from '@/stores/useUIStore';

export function InviteAcceptPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const pushToast = useUIStore((s) => s.pushToast);

  const [token, setToken] = useState(params.get('token') ?? '');
  const [email, setEmail] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const checkToken = async (raw: string) => {
    setStatus('checking');
    setError(null);
    const res = await authService.validateInvitation(raw);
    if (res.valid) {
      setEmail(res.email ?? '');
      setHouseholdName(res.householdName ?? 'Família');
      setStatus('valid');
    } else {
      setStatus('invalid');
      setError(res.error ?? 'Convite inválido ou expirado.');
    }
  };

  useEffect(() => {
    const initial = params.get('token');
    if (initial) {
      void checkToken(initial);
    }
  }, [params]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const user = await authService.acceptInvitation(token, email, password);
      setUser(user);
      pushToast('Convite aceito! Bem-vindo à família CineHouse.', 'success');
      navigate('/perfis', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível ativar sua conta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 sm:p-8 shadow-cinema">
        <div className="mb-6 flex flex-col items-center text-center">
          <CineHouseLogo className="mb-4" />
          <h1 className="font-display text-2xl font-bold text-white">Aceitar convite familiar</h1>
          <p className="mt-1 text-sm text-muted">
            O cadastro no CineHouse é permitido apenas mediante convite do administrador.
          </p>
        </div>

        {status !== 'valid' ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted" htmlFor="invite-token">
                Código do convite
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="invite-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Cole o token recebido"
                  className="w-full rounded-xl border border-border bg-card pl-10 pr-4 py-3 text-sm text-white focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {error && <p className="text-xs text-red-400" role="alert">{error}</p>}

            <button
              type="button"
              disabled={!token.trim() || status === 'checking'}
              onClick={() => void checkToken(token)}
              className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {status === 'checking' ? 'Validando convite...' : 'Validar convite'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Convite válido para <strong>{householdName}</strong> ({email})</span>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted" htmlFor="invite-password">
                Crie sua senha (mín. 8 caracteres)
              </label>
              <input
                id="invite-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted" htmlFor="invite-confirm">
                Confirme sua senha
              </label>
              <input
                id="invite-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white focus:border-primary focus:outline-none"
              />
            </div>

            {error && <p className="text-xs text-red-400" role="alert">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {submitting ? 'Ativando conta...' : 'Concluir cadastro'}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para o login
          </Link>
        </div>
      </div>
    </div>
  );
}
