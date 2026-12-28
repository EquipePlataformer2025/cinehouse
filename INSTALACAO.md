# Guia de Instalação e Uso — CineHouse

Este guia foi escrito para iniciantes, passo a passo.

## 1. Como instalar o Node.js

1. Acesse https://nodejs.org/
2. Baixe a versão **LTS** (recomendada).
3. Execute o instalador e clique em **Avançar** até concluir.
4. Abra o terminal (Prompt de Comando ou PowerShell) e confirme:
   ```bash
   node -v
   npm -v
   ```

## 2. Como executar o projeto no seu computador

1. Extraia o arquivo ZIP do **CineHouse** em uma pasta (ex.: `C:\Projetos\cinehouse`).
2. Abra o terminal dentro dessa pasta.
3. Instale as dependências:
   ```bash
   npm install
   ```
   *(No Windows PowerShell, se aparecer erro de permissão de script, use `npm.cmd install`.)*
4. Copie o arquivo `.env.example` para `.env`:
   - Sem chaves preenchidas, o CineHouse inicia automaticamente em **Modo Demonstração Local** para testes visuais e funcionais.
   - Com as chaves do Supabase e TMDB preenchidas, ele conecta aos serviços reais.
5. Inicie o servidor local:
   ```bash
   npm run dev
   ```
6. Abra o endereço exibido no terminal (normalmente `http://localhost:5173`).

## 3. Como instalar o CineHouse no Android

1. Abra o endereço publicado do CineHouse no **Google Chrome**.
2. Toque no botão **"Instalar CineHouse"** dentro do aplicativo ou no menu **⋮** → **Instalar aplicativo**.
3. Confirme. O ícone aparecerá na tela inicial e abrirá sem a barra do navegador.

## 4. Como instalar o CineHouse no iPhone / iPad

1. Abra o endereço publicado do CineHouse no **Safari**.
2. Toque no botão **Compartilhar** (ícone de quadrado com seta para cima).
3. Role para baixo e escolha **"Adicionar à Tela de Início"**.
4. Toque em **Adicionar**.

> Dica: o botão **"Instalar CineHouse"** dentro do aplicativo exibe esse passo a passo automaticamente no iOS.

## 5. Como instalar o CineHouse no Computador (Windows / macOS)

1. Abra o CineHouse no **Chrome**, **Edge** ou **Brave**.
2. Clique no ícone de instalação na barra de endereços (ou clique em **Instalar CineHouse** no topo/configurações).
3. Confirme em **Instalar**. O app abrirá em uma janela própria.

## 6. Como atualizar o aplicativo posteriormente

1. Envie as alterações do código para o repositório conectado à Netlify (ou faça novo deploy pela CLI/painel).
2. O Service Worker detectará a nova versão automaticamente.
3. Nos dispositivos instalados, abra **Configurações → Verificar atualizações** ou feche e reabra o aplicativo.
