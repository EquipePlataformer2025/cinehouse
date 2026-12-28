import { NavLink } from 'react-router-dom';
import { Bookmark, Clapperboard, Home, Search, Tv } from 'lucide-react';

const ITEMS = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/pesquisa', label: 'Pesquisa', icon: Search, end: false },
  { to: '/filmes', label: 'Filmes', icon: Clapperboard, end: false },
  { to: '/series', label: 'Séries', icon: Tv, end: false },
  { to: '/minha-lista', label: 'Lista', icon: Bookmark, end: false },
];

export function MobileBottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-safe backdrop-blur-md md:hidden"
      aria-label="Navegação inferior"
    >
      <div className="grid h-16 grid-cols-5 items-center px-1">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            aria-label={label === 'Lista' ? 'Minha lista' : label}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-primary' : 'text-muted hover:text-white'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
