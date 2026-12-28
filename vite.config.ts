import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

const ALLOWED_TMDB_PATH = /^(trending|movie|tv|search|discover|genre|person|configuration)(\/|$)/;

function cinehouseLocalApiPlugin(env: Record<string, string>): Plugin {
  const attachMiddleware = (
    middlewares: Connect.Server
  ) => {
    middlewares.use(async (req, res, next) => {
      const rawUrl = req.url ?? '/';
      const parsed = new URL(rawUrl, 'http://localhost');

      if (parsed.pathname === '/api/health') {
        const hasTmdb = Boolean(env.TMDB_READ_ACCESS_TOKEN || env.TMDB_API_KEY);
        const hasSupabase = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(
          JSON.stringify({
            ok: true,
            runtime: 'vite-local-middleware',
            configured: {
              tmdb: hasTmdb,
              supabase: hasSupabase,
            },
            mode: hasSupabase ? 'production-ready' : 'demo-local',
          })
        );
        return;
      }

      if (parsed.pathname.startsWith('/api/tmdb/')) {
        const tmdbPath = parsed.pathname.replace(/^\/api\/tmdb\//, '');
        if (!ALLOWED_TMDB_PATH.test(tmdbPath) || tmdbPath.includes('..')) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Rota TMDB não permitida.' }));
          return;
        }

        const token = env.TMDB_READ_ACCESS_TOKEN;
        const apiKey = env.TMDB_API_KEY;
        if (!token && !apiKey) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(
            JSON.stringify({
              configured: false,
              error: 'Credenciais do TMDB não configuradas no servidor local.',
            })
          );
          return;
        }

        const target = new URL(`https://api.themoviedb.org/3/${tmdbPath}`);
        parsed.searchParams.forEach((value, key) => {
          if (key !== 'api_key') {
            target.searchParams.set(key, value);
          }
        });
        if (!target.searchParams.has('language')) {
          target.searchParams.set('language', 'pt-BR');
        }
        if (!target.searchParams.has('region') && !tmdbPath.startsWith('person/')) {
          target.searchParams.set('region', 'BR');
        }
        if (!token && apiKey) {
          target.searchParams.set('api_key', apiKey);
        }

        try {
          const headers: Record<string, string> = { Accept: 'application/json' };
          if (token) {
            headers.Authorization = `Bearer ${token}`;
          }
          const upstream = await fetch(target.toString(), { headers });
          const body = await upstream.text();
          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cache-Control', upstream.ok ? 'public, max-age=300, stale-while-revalidate=900' : 'no-store');
          res.end(body);
        } catch {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Falha ao consultar a API do TMDB.' }));
        }
        return;
      }

      next();
    });
  };

  return {
    name: 'cinehouse-local-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      cinehouseLocalApiPlugin(env),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'favicon.svg',
          'offline.html',
          'icons/apple-touch-icon.png',
          'icons/icon-192x192.png',
          'icons/icon-512x512.png',
          'icons/maskable-512x512.png',
        ],
        manifest: {
          name: 'CineHouse',
          short_name: 'CineHouse',
          description: 'Sua plataforma privada de filmes e séries para a família.',
          lang: 'pt-BR',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'any',
          theme_color: '#090909',
          background_color: '#090909',
          categories: ['entertainment', 'video'],
          icons: [
            {
              src: '/icons/icon-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Pesquisar',
              short_name: 'Pesquisa',
              description: 'Buscar filmes, séries e atores',
              url: '/pesquisa',
              icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }],
            },
            {
              name: 'Minha lista',
              short_name: 'Lista',
              description: 'Abrir títulos salvos no seu perfil',
              url: '/minha-lista',
              icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }],
            },
            {
              name: 'Filmes',
              short_name: 'Filmes',
              description: 'Explorar catálogo de filmes',
              url: '/filmes',
              icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }],
            },
            {
              name: 'Séries',
              short_name: 'Séries',
              description: 'Explorar catálogo de séries',
              url: '/series',
              icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }],
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          globIgnores: ['media/**', 'subtitles/**'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/\.netlify\//,
            /\.mp4$/i,
            /\.m3u8$/i,
            /\.ts$/i,
            /\.vtt$/i,
          ],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'cinehouse-fonts',
                expiration: {
                  maxEntries: 16,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/image\.tmdb\.org\/t\/p\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'cinehouse-public-images',
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 14,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^\/api\/tmdb\/(trending|movie|tv|genre|discover|configuration)\/.*/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'cinehouse-tmdb-public-meta',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 30,
                },
                cacheableResponse: { statuses: [200] },
              },
            },
          ],
          cleanupOutdatedCaches: true,
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-query': ['@tanstack/react-query', 'zustand'],
            'vendor-supabase': ['@supabase/supabase-js'],
            'vendor-motion': ['framer-motion'],
            'vendor-hls': ['hls.js'],
            'vendor-icons': ['lucide-react'],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/__tests__/setup.ts'],
      include: ['src/__tests__/**/*.test.{ts,tsx}'],
      css: false,
    },
  };
});
