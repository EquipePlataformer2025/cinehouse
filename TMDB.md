# Configuração da API Oficial do TMDB — CineHouse

O TMDB fornece **metadados** (títulos, capas, banners, sinopses, elenco, temporadas, episódios, trailers e recomendações) em **português brasileiro (`pt-BR`)** e região **`BR`**.

> O TMDB **não** fornece os arquivos de vídeo completos — a reprodução é feita pelas fontes autorizadas cadastradas em `/admin`.

## 1. Como obter as credenciais do TMDB

1. Crie uma conta gratuita em https://www.themoviedb.org/signup.
2. Após confirmar o e-mail, acesse **Configurações → API** (`https://www.themoviedb.org/settings/api`).
3. Solicite uma chave de desenvolvedor (escolha uso **Personal / Non-Commercial**).
4. Copie um dos valores abaixo (de preferência o **Token de leitura da API — v4**):
   - **API Read Access Token (v4)** → variável `TMDB_READ_ACCESS_TOKEN`
   - **API Key (v3)** → variável `TMDB_API_KEY`

## 2. Onde colocar a variável de ambiente

> **Importante:** jamais use o prefixo `VITE_` nessas chaves! Elas ficam exclusivamente no servidor (`/api/tmdb/*` via Netlify Functions).

- **No computador local:** adicione no arquivo `.env`:
  ```env
  TMDB_READ_ACCESS_TOKEN=seu_token_v4_aqui
  ```
- **Na Netlify (produção):** vá em **Site configuration → Environment variables**, adicione `TMDB_READ_ACCESS_TOKEN` com escopo **Functions** e marque **Contains secret values**. Faça um novo deploy após salvar.

## 3. Como verificar se está funcionando

Acesse `https://seu-cinehouse.netlify.app/api/health` (ou `http://localhost:5173/api/health` no dev).
O JSON deve retornar:
```json
{ "ok": true, "configured": { "tmdb": true } }
```

## 4. Atribuição Obrigatória

O CineHouse já exibe no rodapé e na página de Configurações a atribuição oficial exigida pelo TMDB:
> *"Este produto utiliza a API do TMDB, mas não é endossado nem certificado pelo TMDB."*
