import { Link } from 'react-router-dom';
import { CineHouseLogo } from '@/components/brand/CineHouseLogo';
import { envConfig } from '@/config/env';

export function Footer() {
  return (
    <footer className="mt-12 border-t border-border bg-surface/50 px-4 sm:px-6 lg:px-12 py-10 pb-28 md:pb-12">
      <div className="mx-auto max-w-[1920px] flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 max-w-md">
          <CineHouseLogo />
          <p className="text-xs text-muted leading-relaxed">
            Plataforma privada de uso exclusivo familiar. Os metadados do catálogo utilizam a API
            oficial do TMDB quando configurada.
          </p>
          <p className="text-[11px] text-muted/80">
            Este produto utiliza a API do TMDB, mas não é endossado nem certificado pelo TMDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
          <Link to="/filmes" className="hover:text-white transition-colors">
            Filmes
          </Link>
          <Link to="/series" className="hover:text-white transition-colors">
            Séries
          </Link>
          <Link to="/novidades" className="hover:text-white transition-colors">
            Novidades
          </Link>
          <Link to="/configuracoes" className="hover:text-white transition-colors">
            Configurações
          </Link>
          {envConfig.isDemoMode && (
            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-300">
              Ambiente Demo Local
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}
