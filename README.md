# CineHouse — Plataforma Privada de Filmes e Séries (PWA)

O **CineHouse** é uma aplicação web progressiva (PWA), responsiva, instalável e segura para reprodução de filmes e séries em ambiente **privado e exclusivo familiar**.

## Principais Recursos

- Identidade visual original cinematográfica (`#090909`, `#121212`, `#191919`, `#E50914`, `#FF2638`) com logo SVG próprio.
- Autenticação privada com **Supabase Auth** (login, manter conectado, recuperar senha e convites familiares controlados pelo administrador).
- Sistema de perfis (**"Quem está assistindo?"**) com avatares vetoriais, perfil infantil com filtro automático de classificação, PIN de 4 dígitos validado no servidor e dados isolados por perfil.
- Integração oficial com a **TMDB API** em `pt-BR` / `BR` protegida por Netlify Functions (`/api/tmdb/*`).
- Pesquisa em tempo real (debounce de 300 ms), histórico, sugestões, busca por atores e 7 filtros combinados.
- Player de vídeo próprio compatível com **MP4 autorizado**, **HLS (`.m3u8`) via HLS.js**, **legendas WebVTT**, **Picture-in-Picture**, toque duplo (`-10s`/`+10s`), bloqueio de controles no celular, contagem regressiva de próximo episódio e retomada automática (**"Continuar de onde parou?"**).
- Painel administrativo protegido (`/admin`) com convites, revogação de acesso, fontes por ID do TMDB, importação em lote CSV/JSON com prévia, destaques da página inicial, erros de reprodução e configuração do nome/logo.
- **PWA instalável** no Android, iPhone (Safari) e computadores (Chrome, Edge, Brave).
- **Modo Demonstração Local** isolado para avaliação imediata quando ainda não há chaves configuradas (estritamente desativado quando o Supabase está configurado).

## Documentação Completa

1. [INSTALACAO.md](./INSTALACAO.md) — Node.js, execução local, instalação no Android, iPhone e PC, e atualização do app.
2. [SUPABASE.md](./SUPABASE.md) — Criar conta, executar migrations SQL, RLS e configurar o primeiro administrador.
3. [TMDB.md](./TMDB.md) — Como obter o token v4 ou chave v3 do TMDB e configurar no servidor.
4. [FONTES-DE-VIDEO.md](./FONTES-DE-VIDEO.md) — Verificação do site de referência (`seriesflixzone.com`), fontes autorizadas e importação CSV/JSON.
5. [ADMINISTRADOR.md](./ADMINISTRADOR.md) — Como convidar familiares, gerenciar perfis, fontes, destaques e configurações.
6. [DEPLOY.md](./DEPLOY.md) — Como publicar na Netlify com variáveis de ambiente seguras.
7. [TASKS.md](./TASKS.md) — Checklist das 20 etapas de desenvolvimento.

## Comandos Principais

```bash
npm install
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

> **Windows PowerShell:** se a política de execução bloquear `npm.ps1`, utilize `npm.cmd` e `npx.cmd` (ex.: `npm.cmd run dev`).

## Atribuição

Este produto utiliza a API do TMDB, mas não é endossado nem certificado pelo TMDB.
Os vídeos de demonstração local utilizam obras licenciadas em Creative Commons Attribution 3.0 da Blender Foundation (*Big Buck Bunny*, *Sintel* e *Tears of Steel*).
