-- ==============================================================================
-- CineHouse — Migration 002: Security Hardening (Crítico, Alto e Médio)
-- Corrige:
--   1. function_search_path_mutable em public.set_updated_at()
--   2. anon_security_definer_function_executable em funções SECURITY DEFINER
-- ==============================================================================

ALTER FUNCTION public.set_updated_at() SET search_path = public;

-- Revoga acesso público/anônimo das funções privilegiadas
REVOKE EXECUTE ON FUNCTION public.accept_invitation_token(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.bootstrap_first_admin(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_access_profile(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_profile_pin(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.user_household_ids() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_profile_pin(uuid, text) FROM PUBLIC, anon;

-- Garante execução apenas para usuários autenticados (exceto validate_invitation_token)
GRANT EXECUTE ON FUNCTION public.accept_invitation_token(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_admin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_profile(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_profile_pin(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_household_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_profile_pin(uuid, text) TO authenticated;

-- Apenas validate_invitation_token permanece acessível para anon (tela de convite)
REVOKE EXECUTE ON FUNCTION public.validate_invitation_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_invitation_token(text) TO anon, authenticated;
