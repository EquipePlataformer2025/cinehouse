-- ==============================================================================
-- CineHouse — Migration 004: Corrige grants SQL (42501 permission denied)
-- Mantém o Row Level Security (RLS) ativo e libera os privilégios necessários
-- ao papel authenticated para que cada usuário gerencie seus perfis e dados.
-- ==============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.households,
  public.household_members,
  public.user_roles,
  public.profiles,
  public.invitations,
  public.favorites,
  public.watch_progress,
  public.watch_history,
  public.video_sources,
  public.featured_content,
  public.search_history,
  public.user_preferences,
  public.content_ratings,
  public.playback_errors,
  public.platform_settings
TO authenticated;

GRANT SELECT ON TABLE public.platform_settings TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
