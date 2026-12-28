import { Outlet } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { Navbar } from './Navbar';
import { MobileBottomNav } from './MobileBottomNav';
import { Footer } from './Footer';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useSpatialNavigation } from '@/hooks/useSpatialNavigation';

export function AppShell() {
  const isOnline = useOnlineStatus();
  useSpatialNavigation(true);

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground overflow-x-hidden">
      <Navbar />
      {!isOnline && (
        <div
          className="fixed inset-x-0 top-16 z-30 flex items-center justify-center gap-2 bg-amber-600/95 px-4 py-2 text-xs font-semibold text-white"
          role="status"
        >
          <WifiOff className="h-3.5 w-3.5" />
          Sem conexão com a internet. Exibindo recursos salvos em cache.
        </div>
      )}
      <main className="flex-1 w-full pb-20 md:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
