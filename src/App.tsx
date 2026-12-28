import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { queryClient } from '@/lib/queryClient';
import { LoadingScreen } from '@/components/brand/LoadingScreen';
import { AppShell } from '@/components/layout/AppShell';
import { AdminGuard, AuthGuard, ProfileGuard } from '@/components/layout/ProtectedRoutes';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { InstallPWAModal } from '@/components/ui/InstallPWAModal';
import { TrailerModal } from '@/components/catalog/TrailerModal';
import { LoginPage } from '@/pages/LoginPage';
import { InviteAcceptPage } from '@/pages/InviteAcceptPage';
import { ProfilesPage } from '@/pages/ProfilesPage';
import { HomePage } from '@/pages/HomePage';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { useUIStore } from '@/stores/useUIStore';

// Code splitting por rota para desempenho em dispositivos com 4 GB RAM
const CatalogPage = lazy(() =>
  import('@/pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const NewReleasesPage = lazy(() =>
  import('@/pages/NewReleasesPage').then((m) => ({ default: m.NewReleasesPage }))
);
const MyListPage = lazy(() =>
  import('@/pages/MyListPage').then((m) => ({ default: m.MyListPage }))
);
const SearchPage = lazy(() =>
  import('@/pages/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const DetailsPage = lazy(() =>
  import('@/pages/DetailsPage').then((m) => ({ default: m.DetailsPage }))
);
const WatchPage = lazy(() =>
  import('@/pages/WatchPage').then((m) => ({ default: m.WatchPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AdminPage = lazy(() =>
  import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const AdminCatalogPage = lazy(() =>
  import('@/pages/AdminCatalogPage').then((m) => ({ default: m.AdminCatalogPage }))
);

function AppBootstrap() {
  const initialize = useAuthStore((s) => s.initialize);
  const user = useAuthStore((s) => s.user);
  const loadProfiles = useProfileStore((s) => s.loadProfiles);
  const loadSettings = useUIStore((s) => s.loadSettings);

  useEffect(() => {
    void initialize();
    void loadSettings();
  }, [initialize, loadSettings]);

  useEffect(() => {
    if (user?.householdId) {
      void loadProfiles(user.householdId);
    }
  }, [user?.householdId, loadProfiles]);

  return (
    <>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/convite" element={<InviteAcceptPage />} />

          <Route element={<AuthGuard />}>
            <Route path="/perfis" element={<ProfilesPage />} />

            <Route element={<ProfileGuard />}>
              <Route path="/assistir/:type/:id" element={<WatchPage />} />

              <Route element={<AppShell />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/filmes" element={<CatalogPage mediaType="movie" />} />
                <Route path="/series" element={<CatalogPage mediaType="tv" />} />
                <Route path="/novidades" element={<NewReleasesPage />} />
                <Route path="/minha-lista" element={<MyListPage />} />
                <Route path="/pesquisa" element={<SearchPage />} />
                <Route path="/detalhes/:type/:id" element={<DetailsPage />} />
                <Route path="/configuracoes" element={<SettingsPage />} />

                <Route element={<AdminGuard />}>
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="/admin/catalogo" element={<AdminCatalogPage />} />
                </Route>
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <ToastContainer />
      <InstallPWAModal />
      <TrailerModal />
    </>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AppBootstrap />
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}

export default App;
