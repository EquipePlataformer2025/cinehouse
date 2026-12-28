import type { Config, Context } from '@netlify/functions';

const JSON_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

export default async (req: Request, _context: Context): Promise<Response> => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método não permitido.' }), {
      status: 405,
      headers: JSON_HEADERS,
    });
  }

  const supabaseUrl = Netlify.env.get('SUPABASE_URL') || Netlify.env.get('VITE_SUPABASE_URL');
  const anonKey = Netlify.env.get('VITE_SUPABASE_ANON_KEY');
  const authHeader = req.headers.get('authorization');

  if (!supabaseUrl || !anonKey) {
    return new Response(JSON.stringify({ error: 'Servidor Supabase não configurado.' }), {
      status: 503,
      headers: JSON_HEADERS,
    });
  }

  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Sessão obrigatória.' }), {
      status: 401,
      headers: JSON_HEADERS,
    });
  }

  const body = (await req.json().catch(() => null)) as {
    profileId?: string;
    pin?: string;
  } | null;

  if (!body?.profileId || !/^\d{4}$/.test(body.pin ?? '')) {
    return new Response(JSON.stringify({ valid: false, error: 'PIN inválido. Informe 4 dígitos.' }), {
      status: 400,
      headers: JSON_HEADERS,
    });
  }

  const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/verify_profile_pin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: authHeader,
    },
    body: JSON.stringify({
      p_profile_id: body.profileId,
      p_pin: body.pin,
    }),
  });

  const payload = await rpcRes.json().catch(() => ({
    valid: false,
    error: 'Falha ao validar PIN no servidor.',
  }));

  return new Response(JSON.stringify(payload), {
    status: rpcRes.ok ? 200 : 400,
    headers: JSON_HEADERS,
  });
};

export const config: Config = {
  path: '/api/profile-pin',
  method: 'POST',
  rateLimit: {
    action: 'rate_limit',
    aggregateBy: ['ip', 'domain'],
    windowLimit: 15,
    windowSize: 60,
  } as Config['rateLimit'],
};
