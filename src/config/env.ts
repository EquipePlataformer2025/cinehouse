const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
const appName = (import.meta.env.VITE_APP_NAME ?? 'CineHouse').trim() || 'CineHouse';
const extraDomains = (import.meta.env.VITE_TRUSTED_EMBED_DOMAINS ?? '')
  .split(',')
  .map((item) => item.trim().toLowerCase())
  .filter(Boolean);

/**
 * Regra de segurança (Seção 23):
 * - Quando VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY estiverem configurados,
 *   o Modo Demonstração é estritamente DESATIVADO em produção e desenvolvimento,
 *   impedindo qualquer bypass de autenticação real.
 * - O Modo Demonstração local só é ativado quando as credenciais externas ainda
 *   não foram fornecidas no ambiente.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const isDemoMode = !isSupabaseConfigured;
export const isProductionBuild = import.meta.env.PROD;

export const envConfig = {
  supabaseUrl,
  supabaseAnonKey,
  appName,
  extraTrustedEmbedDomains: extraDomains,
  isSupabaseConfigured,
  isDemoMode,
  isProductionBuild,
  tmdbProxyBase: '/api/tmdb',
} as const;
