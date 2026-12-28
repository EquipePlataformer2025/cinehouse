# Configuração do Supabase — CineHouse

## 1. Criar sua conta e projeto no Supabase

1. Acesse https://supabase.com/ e crie uma conta gratuita.
2. Clique em **New project**.
3. Escolha um nome (ex.: `cinehouse-familia`), uma senha forte para o banco e a região mais próxima (ex.: `South America (São Paulo)`).
4. Aguarde a criação do projeto (1 a 2 minutos).

## 2. Executar as migrations SQL

1. No menu lateral do Supabase, clique em **SQL Editor**.
2. Clique em **New query**.
3. Abra o arquivo `supabase/migrations/001_cinehouse_schema.sql` deste projeto, copie todo o conteúdo, cole no editor e clique em **Run**.
4. *(Opcional)* Para cadastrar 3 vídeos abertos Creative Commons de teste imediato, execute também o conteúdo de `supabase/seed.sql`.

## 3. Onde encontrar as variáveis de ambiente do Supabase

No painel do Supabase, vá em **Project Settings → API**:

- `Project URL` → cole em `VITE_SUPABASE_URL` e `SUPABASE_URL`
- `anon public key` → cole em `VITE_SUPABASE_ANON_KEY`
- `service_role key` → **NUNCA** coloque com prefixo `VITE_`! Use apenas em `SUPABASE_SERVICE_ROLE_KEY` nas variáveis de servidor da Netlify (opcional, usada apenas para criação server-side de convites).

## 4. Desativar cadastros públicos (Segurança Privada)

1. Vá em **Authentication → Providers → Email**.
2. Desative **Allow new users to sign up** se quiser criar contas manualmente pelo painel, ou mantenha ativado **apenas** quando usar o fluxo de convite validado por token.
3. Em **Authentication → URL Configuration**, adicione a URL publicada na Netlify em **Site URL** e **Redirect URLs** (ex.: `https://seu-cinehouse.netlify.app/login`).

## 5. Como criar o primeiro administrador com segurança

1. No painel do Supabase, vá em **Authentication → Users → Add user → Create new user**.
2. Cadastre o seu e-mail e uma senha forte (marque **Auto Confirm User**).
3. No **SQL Editor**, execute (substituindo pelo seu e-mail):
   ```sql
   DO $$
   DECLARE
     v_uid uuid;
     v_hh uuid;
   BEGIN
     SELECT id INTO v_uid FROM auth.users WHERE email = 'SEU_EMAIL@EXEMPLO.COM';
     INSERT INTO public.user_roles (user_id, role, granted_by)
     VALUES (v_uid, 'admin', v_uid)
     ON CONFLICT (user_id) DO UPDATE SET role = 'admin';

     INSERT INTO public.households (name, owner_user_id)
     VALUES ('Minha Família', v_uid)
     RETURNING id INTO v_hh;

     INSERT INTO public.household_members (household_id, user_id, email, member_role, status)
     VALUES (v_hh, v_uid, 'SEU_EMAIL@EXEMPLO.COM', 'owner', 'active');

     INSERT INTO public.profiles (household_id, owner_user_id, name, avatar_id, is_kids, maturity_limit)
     VALUES (v_hh, v_uid, 'Admin', 'cinema-red', false, '18');
   END $$;
   ```
4. Nenhum usuário comum pode atribuir o papel `admin` a si mesmo graças às políticas de **Row Level Security (RLS)**.
