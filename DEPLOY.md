# Guia de Publicação na Netlify — CineHouse

O projeto já inclui `netlify.toml`, redirecionamento SPA (`/* → /index.html 200`), headers de segurança (CSP, HSTS, X-Frame-Options) e Netlify Functions v2 (`netlify/functions/*.mts`).

## 1. Publicar pelo GitHub + Netlify

1. Crie um repositório privado no GitHub e envie os arquivos do projeto (`node_modules` e `.env` já estão no `.gitignore`).
2. Acesse https://app.netlify.com/ e clique em **Add new site → Import an existing project**.
3. Conecte seu repositório. A Netlify detectará automaticamente:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`

## 2. Configurar as variáveis de ambiente na Netlify

Em **Site configuration → Environment variables**, adicione:

| Variável | Onde usar | Secreta? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Builds | Não (pública) |
| `VITE_SUPABASE_ANON_KEY` | Builds | Não (protegida por RLS) |
| `VITE_APP_NAME` | Builds | Não (ex.: `CineHouse`) |
| `TMDB_READ_ACCESS_TOKEN` | Functions | **Sim** (marcar *Contains secret values*) |
| `SUPABASE_URL` | Functions | Não |
| `SUPABASE_SERVICE_ROLE_KEY` | Functions | **Sim** (opcional, apenas convites server-side) |
| `SITE_URL` | Functions | Não (ex.: `https://seu-cinehouse.netlify.app`) |

> **Atenção:** variáveis colocadas em `netlify.toml` não chegam às Netlify Functions em runtime. Sempre configure-as no painel ou CLI da Netlify e dispare um novo deploy.

## 3. HTTPS e PWA

A Netlify fornece HTTPS automático gratuito. Assim que o deploy concluir:
- Teste `/api/health` para confirmar se `tmdb` e `supabase` estão `true`.
- Teste a instalação do PWA no Android, iPhone e computador (veja [INSTALACAO.md](./INSTALACAO.md)).
