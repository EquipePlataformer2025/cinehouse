-- ==============================================================================
-- CineHouse — Migration 001: Schema Completo, Índices, RPCs e RLS
-- Banco: Supabase PostgreSQL
-- Seguro para execução repetida (idempotente) no SQL Editor do Supabase.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- Funções utilitárias de timestamp
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 1. households (Famílias / Grupos privados)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ------------------------------------------------------------------------------
-- 2. household_members (Usuários pertencentes a uma família)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.household_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  member_role text NOT NULL DEFAULT 'member' CHECK (member_role IN ('owner', 'member')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  joined_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (household_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_household_members_user ON public.household_members(user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_household_members_household ON public.household_members(household_id);

-- ------------------------------------------------------------------------------
-- 3. user_roles (Papéis globais da plataforma — protegido contra auto-promoção)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'member')),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ------------------------------------------------------------------------------
-- 4. profiles (Perfis individuais de cada família)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 32),
  avatar_id text NOT NULL DEFAULT 'cinema-red',
  is_kids boolean NOT NULL DEFAULT false,
  maturity_limit text NOT NULL DEFAULT '18' CHECK (maturity_limit IN ('L', '10', '12', '14', '16', '18')),
  has_pin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (household_id, name)
);

CREATE INDEX IF NOT EXISTS idx_profiles_household ON public.profiles(household_id);

-- Tabela auxiliar blindada para hashes de PIN (nenhum usuário tem SELECT direto)
CREATE TABLE IF NOT EXISTS public.profile_pins (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  pin_hash text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ------------------------------------------------------------------------------
-- 5. invitations (Convites familiares controlados pelo administrador)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token_hash text NOT NULL UNIQUE,
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz NOT NULL,
  accepted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_invitations_email ON public.invitations(lower(email));
CREATE INDEX IF NOT EXISTS idx_invitations_status ON public.invitations(status, expires_at);

-- ------------------------------------------------------------------------------
-- 6. favorites (Minha lista por perfil)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tmdb_id integer NOT NULL CHECK (tmdb_id > 0),
  media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
  title text NOT NULL,
  poster_path text,
  backdrop_path text,
  release_year text,
  vote_average numeric(3,1) DEFAULT 0,
  genre_ids integer[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (profile_id, tmdb_id, media_type)
);

CREATE INDEX IF NOT EXISTS idx_favorites_profile ON public.favorites(profile_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 7. watch_progress (Continuar assistindo sincronizado entre dispositivos)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.watch_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tmdb_id integer NOT NULL CHECK (tmdb_id > 0),
  media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
  season_number integer NOT NULL DEFAULT 0 CHECK (season_number >= 0),
  episode_number integer NOT NULL DEFAULT 0 CHECK (episode_number >= 0),
  title text NOT NULL,
  episode_title text,
  poster_path text,
  backdrop_path text,
  current_seconds numeric(10,2) NOT NULL DEFAULT 0 CHECK (current_seconds >= 0),
  duration_seconds numeric(10,2) NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  percent_watched numeric(5,2) NOT NULL DEFAULT 0 CHECK (percent_watched BETWEEN 0 AND 100),
  completed boolean NOT NULL DEFAULT false,
  dismissed boolean NOT NULL DEFAULT false,
  last_watched_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (profile_id, tmdb_id, media_type, season_number, episode_number)
);

CREATE INDEX IF NOT EXISTS idx_watch_progress_continue
  ON public.watch_progress(profile_id, last_watched_at DESC)
  WHERE completed = false AND dismissed = false;

-- ------------------------------------------------------------------------------
-- 8. watch_history (Histórico individual de reprodução)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.watch_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tmdb_id integer NOT NULL CHECK (tmdb_id > 0),
  media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
  season_number integer,
  episode_number integer,
  title text NOT NULL,
  poster_path text,
  genre_ids integer[] NOT NULL DEFAULT '{}',
  watched_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_watch_history_profile ON public.watch_history(profile_id, watched_at DESC);

-- ------------------------------------------------------------------------------
-- 9. video_sources (Fontes de vídeo autorizadas, independentes do TMDB)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.video_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tmdb_id integer NOT NULL CHECK (tmdb_id > 0),
  media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
  season_number integer CHECK (season_number IS NULL OR season_number >= 1),
  episode_number integer CHECK (episode_number IS NULL OR episode_number >= 1),
  title text,
  url text NOT NULL CHECK (url ~* '^(https://|/)'),
  playback_type text NOT NULL CHECK (playback_type IN ('mp4', 'hls', 'embed', 'external', 'personal')),
  language text NOT NULL DEFAULT 'pt-BR',
  quality text NOT NULL DEFAULT '1080p',
  server_name text NOT NULL DEFAULT 'Servidor Principal',
  subtitles jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'error')),
  priority integer NOT NULL DEFAULT 1 CHECK (priority BETWEEN 1 AND 100),
  license_note text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_video_sources_lookup
  ON public.video_sources(tmdb_id, media_type, season_number, episode_number, status, priority);

-- ------------------------------------------------------------------------------
-- 10. featured_content (Destaques escolhidos pelo admin para o banner da home)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.featured_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tmdb_id integer NOT NULL CHECK (tmdb_id > 0),
  media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
  title text NOT NULL,
  overview text,
  backdrop_path text,
  poster_path text,
  release_year text,
  sort_order integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (tmdb_id, media_type)
);

-- ------------------------------------------------------------------------------
-- 11. search_history (Histórico de pesquisas por perfil)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.search_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  query text NOT NULL CHECK (char_length(btrim(query)) BETWEEN 1 AND 120),
  searched_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (profile_id, query)
);

CREATE INDEX IF NOT EXISTS idx_search_history_profile ON public.search_history(profile_id, searched_at DESC);

-- ------------------------------------------------------------------------------
-- 12. user_preferences (Preferências persistentes por perfil)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_preferences (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  autoplay_next_episode boolean NOT NULL DEFAULT true,
  preferred_quality text NOT NULL DEFAULT 'auto' CHECK (preferred_quality IN ('auto', '2160p', '1080p', '720p', '480p')),
  audio_language text NOT NULL DEFAULT 'pt-BR',
  subtitle_language text NOT NULL DEFAULT 'pt-BR',
  subtitle_size text NOT NULL DEFAULT 'medium' CHECK (subtitle_size IN ('small', 'medium', 'large')),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ------------------------------------------------------------------------------
-- 13. content_ratings (Avaliações 1–5 por perfil para recomendações)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.content_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tmdb_id integer NOT NULL CHECK (tmdb_id > 0),
  media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  genre_ids integer[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (profile_id, tmdb_id, media_type)
);

-- ------------------------------------------------------------------------------
-- 14. playback_errors (Registro técnico de falhas de reprodução)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.playback_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid REFERENCES public.video_sources(id) ON DELETE SET NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  tmdb_id integer NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
  error_code text NOT NULL,
  error_message text NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_playback_errors_recent ON public.playback_errors(resolved, created_at DESC);

-- ------------------------------------------------------------------------------
-- 15. platform_settings (Configurações globais da plataforma)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  platform_name text NOT NULL DEFAULT 'CineHouse' CHECK (char_length(btrim(platform_name)) BETWEEN 2 AND 40),
  logo_url text,
  trusted_embed_domains text[] NOT NULL DEFAULT ARRAY[
    'youtube-nocookie.com',
    'www.youtube-nocookie.com',
    'player.vimeo.com',
    'iframe.mediadelivery.net'
  ],
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

INSERT INTO public.platform_settings (id, platform_name)
VALUES (1, 'CineHouse')
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- Triggers de updated_at
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'households', 'user_roles', 'profiles', 'watch_progress',
    'video_sources', 'user_preferences', 'content_ratings', 'platform_settings'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      t, t
    );
  END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- Funções auxiliares de autorização (SECURITY DEFINER)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.user_household_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT household_id
  FROM public.household_members
  WHERE user_id = auth.uid() AND status = 'active';
$$;

CREATE OR REPLACE FUNCTION public.can_access_profile(p_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_profile_id
      AND (
        public.is_admin()
        OR p.household_id IN (SELECT public.user_household_ids())
      )
  );
$$;

-- ------------------------------------------------------------------------------
-- Bootstrap seguro do primeiro administrador (executa somente se NÃO existir admin)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bootstrap_first_admin(p_household_name text DEFAULT 'Família Principal')
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_household_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    RAISE EXCEPTION 'O administrador inicial já foi configurado.';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (v_uid, 'admin', v_uid);

  INSERT INTO public.households (name, owner_user_id)
  VALUES (coalesce(nullif(btrim(p_household_name), ''), 'Família Principal'), v_uid)
  RETURNING id INTO v_household_id;

  INSERT INTO public.household_members (household_id, user_id, email, member_role, status)
  VALUES (v_household_id, v_uid, v_email, 'owner', 'active');

  INSERT INTO public.profiles (household_id, owner_user_id, name, avatar_id, is_kids, maturity_limit)
  VALUES (v_household_id, v_uid, 'Principal', 'cinema-red', false, '18')
  ON CONFLICT (household_id, name) DO NOTHING;

  RETURN v_household_id;
END;
$$;

-- ------------------------------------------------------------------------------
-- PIN de perfil seguro com bcrypt e bloqueio contra força bruta
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_profile_pin(
  p_profile_id uuid,
  p_current_pin text,
  p_new_pin text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_existing public.profile_pins%ROWTYPE;
BEGIN
  IF NOT public.can_access_profile(p_profile_id) THEN
    RAISE EXCEPTION 'Sem permissão para alterar este perfil.';
  END IF;

  SELECT * INTO v_existing FROM public.profile_pins WHERE profile_id = p_profile_id;

  IF FOUND AND (p_current_pin IS NULL OR crypt(p_current_pin, v_existing.pin_hash) <> v_existing.pin_hash) THEN
    RAISE EXCEPTION 'PIN atual incorreto.';
  END IF;

  IF p_new_pin IS NULL OR btrim(p_new_pin) = '' THEN
    DELETE FROM public.profile_pins WHERE profile_id = p_profile_id;
    UPDATE public.profiles SET has_pin = false WHERE id = p_profile_id;
    RETURN true;
  END IF;

  IF p_new_pin !~ '^\d{4}$' THEN
    RAISE EXCEPTION 'O PIN deve conter exatamente 4 dígitos numéricos.';
  END IF;

  INSERT INTO public.profile_pins (profile_id, pin_hash, failed_attempts, locked_until)
  VALUES (p_profile_id, crypt(p_new_pin, gen_salt('bf')), 0, NULL)
  ON CONFLICT (profile_id) DO UPDATE
    SET pin_hash = crypt(p_new_pin, gen_salt('bf')),
        failed_attempts = 0,
        locked_until = NULL,
        updated_at = timezone('utc', now());

  UPDATE public.profiles SET has_pin = true WHERE id = p_profile_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_profile_pin(
  p_profile_id uuid,
  p_pin text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.profile_pins%ROWTYPE;
  v_attempts integer;
  v_locked timestamptz;
BEGIN
  IF NOT public.can_access_profile(p_profile_id) THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Acesso negado.');
  END IF;

  SELECT * INTO v_row FROM public.profile_pins WHERE profile_id = p_profile_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', true, 'remaining_attempts', 5);
  END IF;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > timezone('utc', now()) THEN
    RETURN jsonb_build_object(
      'valid', false,
      'locked_until', v_row.locked_until,
      'error', 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
    );
  END IF;

  IF p_pin IS NOT NULL AND crypt(p_pin, v_row.pin_hash) = v_row.pin_hash THEN
    UPDATE public.profile_pins
    SET failed_attempts = 0, locked_until = NULL, updated_at = timezone('utc', now())
    WHERE profile_id = p_profile_id;
    RETURN jsonb_build_object('valid', true, 'remaining_attempts', 5);
  END IF;

  v_attempts := v_row.failed_attempts + 1;
  IF v_attempts >= 5 THEN
    v_locked := timezone('utc', now()) + interval '5 minutes';
    UPDATE public.profile_pins
    SET failed_attempts = 0, locked_until = v_locked, updated_at = timezone('utc', now())
    WHERE profile_id = p_profile_id;
    RETURN jsonb_build_object(
      'valid', false,
      'locked_until', v_locked,
      'remaining_attempts', 0,
      'error', 'PIN incorreto. Perfil bloqueado por 5 minutos.'
    );
  END IF;

  UPDATE public.profile_pins
  SET failed_attempts = v_attempts, updated_at = timezone('utc', now())
  WHERE profile_id = p_profile_id;

  RETURN jsonb_build_object(
    'valid', false,
    'remaining_attempts', 5 - v_attempts,
    'error', format('PIN incorreto. Restam %s tentativa(s).', 5 - v_attempts)
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- Validação e aceite de convite familiar (sempre atribui role = 'member')
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_invitation_token(p_token_hash text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT coalesce(
    (
      SELECT jsonb_build_object(
        'valid', true,
        'email', i.email,
        'household_name', h.name,
        'expires_at', i.expires_at
      )
      FROM public.invitations i
      JOIN public.households h ON h.id = i.household_id
      WHERE i.token_hash = p_token_hash
        AND i.status = 'pending'
        AND i.expires_at > timezone('utc', now())
      LIMIT 1
    ),
    jsonb_build_object('valid', false, 'error', 'Convite inválido, utilizado ou expirado.')
  );
$$;

CREATE OR REPLACE FUNCTION public.accept_invitation_token(p_token_hash text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_inv public.invitations%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória para aceitar convite.';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  SELECT * INTO v_inv
  FROM public.invitations
  WHERE token_hash = p_token_hash
    AND status = 'pending'
    AND expires_at > timezone('utc', now())
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite inválido ou expirado.';
  END IF;

  IF lower(v_inv.email) <> lower(coalesce(v_email, '')) THEN
    RAISE EXCEPTION 'Este convite pertence a outro endereço de e-mail.';
  END IF;

  INSERT INTO public.household_members (household_id, user_id, email, member_role, status)
  VALUES (v_inv.household_id, v_uid, v_email, 'member', 'active')
  ON CONFLICT (household_id, user_id) DO UPDATE SET status = 'active';

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (v_uid, 'member', v_inv.invited_by)
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.invitations
  SET status = 'accepted',
      accepted_by = v_uid,
      accepted_at = timezone('utc', now())
  WHERE id = v_inv.id;

  RETURN true;
END;
$$;

-- ------------------------------------------------------------------------------
-- Row Level Security (RLS) em TODAS as tabelas
-- ------------------------------------------------------------------------------
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.featured_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playback_errors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- households
DROP POLICY IF EXISTS households_select ON public.households;
CREATE POLICY households_select ON public.households
  FOR SELECT TO authenticated
  USING (public.is_admin() OR id IN (SELECT public.user_household_ids()));

DROP POLICY IF EXISTS households_admin_all ON public.households;
CREATE POLICY households_admin_all ON public.households
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- household_members
DROP POLICY IF EXISTS household_members_select ON public.household_members;
CREATE POLICY household_members_select ON public.household_members
  FOR SELECT TO authenticated
  USING (public.is_admin() OR user_id = auth.uid() OR household_id IN (SELECT public.user_household_ids()));

DROP POLICY IF EXISTS household_members_admin_write ON public.household_members;
CREATE POLICY household_members_admin_write ON public.household_members
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- user_roles (usuário só lê seu próprio papel; apenas admin gerencia)
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS user_roles_admin_write ON public.user_roles;
CREATE POLICY user_roles_admin_write ON public.user_roles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_admin() OR household_id IN (SELECT public.user_household_ids()));

DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR household_id IN (SELECT public.user_household_ids()));

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR household_id IN (SELECT public.user_household_ids()))
  WITH CHECK (public.is_admin() OR household_id IN (SELECT public.user_household_ids()));

DROP POLICY IF EXISTS profiles_delete ON public.profiles;
CREATE POLICY profiles_delete ON public.profiles
  FOR DELETE TO authenticated
  USING (public.is_admin() OR household_id IN (SELECT public.user_household_ids()));

-- profile_pins: nenhuma política de acesso direto (somente via RPC SECURITY DEFINER)
DROP POLICY IF EXISTS profile_pins_deny_all ON public.profile_pins;
CREATE POLICY profile_pins_deny_all ON public.profile_pins
  FOR ALL TO authenticated
  USING (false)
  WITH CHECK (false);

-- invitations (somente admin lista/cria/revoga)
DROP POLICY IF EXISTS invitations_admin_all ON public.invitations;
CREATE POLICY invitations_admin_all ON public.invitations
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Tabelas isoladas por profile_id
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'favorites', 'watch_progress', 'watch_history',
    'search_history', 'user_preferences', 'content_ratings'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_access ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_access ON public.%I FOR ALL TO authenticated USING (public.can_access_profile(profile_id)) WITH CHECK (public.can_access_profile(profile_id))',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- video_sources (membros ativos leem ativas; admin gerencia tudo)
DROP POLICY IF EXISTS video_sources_select ON public.video_sources;
CREATE POLICY video_sources_select ON public.video_sources
  FOR SELECT TO authenticated
  USING (public.is_admin() OR status = 'active');

DROP POLICY IF EXISTS video_sources_admin_write ON public.video_sources;
CREATE POLICY video_sources_admin_write ON public.video_sources
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- featured_content (membros leem ativos; admin gerencia)
DROP POLICY IF EXISTS featured_content_select ON public.featured_content;
CREATE POLICY featured_content_select ON public.featured_content
  FOR SELECT TO authenticated
  USING (public.is_admin() OR active = true);

DROP POLICY IF EXISTS featured_content_admin_write ON public.featured_content;
CREATE POLICY featured_content_admin_write ON public.featured_content
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- playback_errors (qualquer membro autenticado reporta; apenas admin lê/resolve)
DROP POLICY IF EXISTS playback_errors_insert ON public.playback_errors;
CREATE POLICY playback_errors_insert ON public.playback_errors
  FOR INSERT TO authenticated
  WITH CHECK (profile_id IS NULL OR public.can_access_profile(profile_id));

DROP POLICY IF EXISTS playback_errors_admin_select ON public.playback_errors;
CREATE POLICY playback_errors_admin_select ON public.playback_errors
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS playback_errors_admin_update ON public.playback_errors;
CREATE POLICY playback_errors_admin_update ON public.playback_errors
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- platform_settings (leitura pública autenticada/anon do nome e logo; escrita apenas admin)
DROP POLICY IF EXISTS platform_settings_select ON public.platform_settings;
CREATE POLICY platform_settings_select ON public.platform_settings
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS platform_settings_admin_write ON public.platform_settings;
CREATE POLICY platform_settings_admin_write ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Permissões explícitas de execução de RPC
REVOKE ALL ON FUNCTION public.validate_invitation_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_invitation_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_invitation_token(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_admin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_profile_pin(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_profile_pin(uuid, text) TO authenticated;
