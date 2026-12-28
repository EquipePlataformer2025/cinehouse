import type { Config, Context } from '@netlify/functions';

const JSON_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

export default async (req: Request, _context: Context): Promise<Response> => {
  const hasTmdb = Boolean(
    Netlify.env.get('TMDB_READ_ACCESS_TOKEN') || Netlify.env.get('TMDB_API_KEY')
  );
  const hasSupabase = Boolean(
    Netlify.env.get('VITE_SUPABASE_URL') || Netlify.env.get('SUPABASE_URL')
  );
  const hasServiceRole = Boolean(Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY'));

  return new Response(
    JSON.stringify({
      ok: req.method === 'GET',
      runtime: 'netlify-functions',
      configured: {
        tmdb: hasTmdb,
        supabase: hasSupabase,
        invitationsServer: hasSupabase && hasServiceRole,
      },
    }),
    { status: 200, headers: JSON_HEADERS }
  );
};

export const config: Config = {
  path: '/api/health',
  method: 'GET',
};
