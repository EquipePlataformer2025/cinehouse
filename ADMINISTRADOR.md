# Manual do Administrador — CineHouse

A rota `/admin` é protegida e acessível somente por usuários com papel `admin` na tabela `user_roles`.

## 1. Resumo e Erros de Reprodução
- Veja o total de membros ativos, perfis, fontes ativas/inativas e destaques.
- Consulte falhas registradas automaticamente pelo player após 3 tentativas de reconexão e marque-as como resolvidas.

## 2. Convidar Familiares e Revogar Acessos
1. Acesse `/admin → Família e Convites`.
2. Digite o e-mail do familiar e clique em **Gerar convite**.
3. Copie o link gerado (`/convite?token=...`) e envie ao familiar.
4. O convite só funciona para o e-mail indicado, expira automaticamente em 7 dias e cria apenas contas com papel `member` (nunca `admin`).
5. Você pode revogar convites pendentes ou desativar o acesso de qualquer membro a qualquer momento.

## 3. Gerenciar Fontes de Vídeo e Destaques
- Use `/admin → Fontes de Vídeo` para adicionar, ativar, desativar ou excluir fontes.
- Use `/admin → Destaques` para escolher quais filmes e séries aparecem no banner rotativo principal da página inicial.

## 4. Personalizar Nome e Logotipo
- Em `/admin → Plataforma`, altere o **nome da plataforma**, a **URL do logotipo personalizado** e a lista de **domínios confiáveis para embed**.
- As alterações refletem imediatamente no topo do aplicativo e no título da aba do navegador.
