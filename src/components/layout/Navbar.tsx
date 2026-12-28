import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Download,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CineHouseLogo } from '@/components/brand/CineHouseLogo';
import { AvatarGraphic } from '@/components/profiles/AvatarGraphic';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { useUIStore } from '@/stores/useUIStore';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { envConfig } from '@/config/env';

const NAV_LINKS = [
  { to: '/', label: 'Início', end: true },
  { to: '/filmes', label: 'Filmes', end: false },
  { to: '/series', label: 'Séries', end: false },
  { to: '/novidades', label: 'Novidades', end: false },
  { to: '/minha-lista', label: 'Minha lista', end: false },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tmdbLive, setTmdbLive] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const clearActiveProfile = useProfileStore((s) => s.clearActiveProfile);
  const setInstallModalOpen = useUIStore((s) => s.setInstallModalOpen);
  const { isInstalled } = usePWAInstall();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { configured?: { tmdb?: boolean } } | null) => {
        if (active && payload?.configured?.tmdb) {
          setTmdbLive(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleSwitchProfile = () => {
    setMenuOpen(false);
    clearActiveProfile();
    navigate('/perfis');
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    clearActiveProfile();
    await logout();
    navigate('/login');
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 pt-safe transition-colors duration-300 ${
        scrolled
          ? 'bg-background/95 backdrop-blur-md border-b border-border/80'
          : 'bg-gradient-to-b from-black/85 via-black/45 to-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1920px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-12">
        <div className="flex items-center gap-6 lg:gap-9 min-w-0">
          <Link to="/" className="shrink-0 focus-visible:ring-0" aria-label="Ir para o início">
            <CineHouseLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-1 lg:gap-2" aria-label="Navegação principal">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-muted hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {envConfig.isDemoMode && (
            <span
              className={`hidden lg:inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                tmdbLive
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
              }`}
              title={
                tmdbLive
                  ? 'API oficial do TMDB ativa neste ambiente; contas e histórico locais'
                  : 'Credenciais Supabase/TMDB não configuradas neste ambiente'
              }
            >
              {tmdbLive ? 'TMDB Ao Vivo · Demo Local' : 'Modo Demonstração'}
            </span>
          )}

          {!isInstalled && (
            <button
              type="button"
              onClick={() => setInstallModalOpen(true)}
              className="hidden xl:inline-flex items-center gap-1.5 rounded-lg border border-border bg-card/80 px-3 py-1.5 text-xs font-semibold text-white hover:border-primary/70 hover:bg-card transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              Instalar CineHouse
            </button>
          )}

          <Link
            to="/pesquisa"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Pesquisar"
            title="Pesquisar"
          >
            <Search className="h-5 w-5" />
          </Link>

          <Link
            to="/configuracoes"
            className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Configurações"
            title="Configurações"
          >
            <Settings className="h-5 w-5" />
          </Link>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-lg p-1 hover:bg-white/10 transition-colors"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Menu do perfil"
            >
              <AvatarGraphic avatarId={activeProfile?.avatarId ?? 'cinema-red'} size="sm" />
              <span className="hidden lg:inline text-xs font-semibold text-white max-w-[100px] truncate">
                {activeProfile?.name ?? 'Perfil'}
              </span>
              <ChevronDown className={`h-4 w-4 text-muted transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </button>

            {menuOpen && (
              <div
                className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-surface/95 p-2 shadow-cinema backdrop-blur-md"
                role="menu"
              >
                <div className="border-b border-border px-3 py-2.5 mb-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {activeProfile?.name ?? 'Perfil'}
                    {activeProfile?.isKids && (
                      <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        KIDS
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted truncate">{user?.email}</p>
                </div>

                <button
                  type="button"
                  onClick={handleSwitchProfile}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-white hover:bg-card transition-colors"
                  role="menuitem"
                >
                  <Users className="h-4 w-4 text-muted" />
                  Trocar de perfil
                </button>

                <Link
                  to="/configuracoes"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-white hover:bg-card transition-colors"
                  role="menuitem"
                >
                  <Settings className="h-4 w-4 text-muted" />
                  Configurações
                </Link>

                {!isInstalled && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setInstallModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-white hover:bg-card transition-colors"
                    role="menuitem"
                  >
                    <Download className="h-4 w-4 text-primary" />
                    Instalar CineHouse
                  </button>
                )}

                {user?.role === 'admin' && (
                  <>
                    <Link
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-white hover:bg-card transition-colors"
                      role="menuitem"
                    >
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      Painel administrativo
                    </Link>
                    <Link
                      to="/admin/catalogo"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-white hover:bg-card transition-colors"
                      role="menuitem"
                    >
                      <ShieldCheck className="h-4 w-4 text-muted" />
                      Catálogo e players (Admin)
                    </Link>
                  </>
                )}

                <div className="my-1 border-t border-border" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                  role="menuitem"
                >
                  <LogOut className="h-4 w-4" />
                  Sair da conta
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
