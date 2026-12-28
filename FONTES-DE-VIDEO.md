# Fontes de Vídeo Autorizadas — CineHouse

## 1. Resultado da verificação do site de referência

Site informado: `https://www.seriesflixzone.com/`

Após verificação pública: **não foi encontrada documentação pública, API oficial, termos de integração para desenvolvedores ou reprodutor incorporável autorizado** para o site `seriesflixzone.com`.

Em respeito às diretrizes de segurança e aos termos de uso:
- O CineHouse **não** realiza scraping, não contorna autenticação/DRM e não tenta burlar bloqueios de incorporação.
- A plataforma foi construída com uma **arquitetura modular de fontes** totalmente independente do catálogo do TMDB, permitindo conectar qualquer servidor ou provedor autorizado sem precisar reconstruir o código.

## 2. Tipos de fonte suportados

| Tipo (`playback_type`) | Descrição |
| --- | --- |
| `mp4` | Link HTTPS direto de arquivo `.mp4` autorizado ou servidor local (`/media/...`). |
| `hls` | Streaming adaptativo `.m3u8` (compatível com HLS.js, qualidade e faixas de áudio). |
| `embed` | Players incorporáveis permitidos (restritos à lista de domínios confiáveis). |
| `external` | Link oficial externo aberto em nova aba no provedor autorizado. |
| `personal` | Servidor pessoal autorizado da família (ex.: Nginx, Cloudflare R2, MinIO, Jellyfin autorizado). |

## 3. Como cadastrar fontes pelo painel administrativo

1. Entre como administrador e acesse `/admin → Fontes de Vídeo`.
2. Informe o **ID do TMDB** e escolha **Filme** ou **Série**.
3. Clique no ícone de **lupa** para preencher o título automaticamente.
4. Para séries, informe também **Temporada** e **Episódio**.
5. Cole a **URL autorizada** (HTTPS), selecione o tipo, idioma, qualidade, servidor e prioridade.
6. Clique em **Salvar fonte de vídeo**.

> Se um título não possuir fonte ativa cadastrada, a página de detalhes exibe uma mensagem clara de indisponibilidade e **não** apresenta um botão de reprodução enganoso.

## 4. Importação em lote via CSV ou JSON

Acesse `/admin → Importar CSV/JSON`.

Exemplo **CSV**:
```csv
tmdb_id,media_type,season_number,episode_number,title,url,playback_type,language,quality,server_name,priority
10378,movie,,,Big Buck Bunny,https://www.w3schools.com/html/mov_bbb.mp4,mp4,pt-BR,720p,Big Buck Bunny Demo,1
```

Exemplo **JSON**:
```json
[
  {
    "tmdb_id": 130925,
    "media_type": "movie",
    "title": "Tears of Steel",
    "url": "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    "playback_type": "hls",
    "language": "en",
    "quality": "1080p",
    "server_name": "Mux HLS Demo",
    "priority": 1
  }
]
```

Antes de gravar, clique em **"Validar e visualizar prévia"** para conferir cada linha. URLs inseguras (`javascript:`, `data:`, HTTP externo ou domínios embed não autorizados) são bloqueadas automaticamente.

## 5. Domínios confiáveis para embed

Por padrão, apenas:
- `youtube-nocookie.com` / `www.youtube-nocookie.com`
- `player.vimeo.com`
- `iframe.mediadelivery.net`

Você pode adicionar seus próprios domínios confiáveis em `/admin → Plataforma` ou na variável `VITE_TRUSTED_EMBED_DOMAINS`.
