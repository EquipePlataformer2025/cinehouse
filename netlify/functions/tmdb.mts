import type { Config, Context } from '@netlify/functions';

const ALLOWED_TMDB_PATH = /^(trending|movie|tv|search|discover|genre|person|configuration)(\/|$)/;

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export default async (req: Request, _context: Context): Promise<Response> => {
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Método não permitido.' }), {
      status: 405,
      headers: { ...SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  const incomingUrl = new URL(req.url);
  const tmdbPath = incomingUrl.pathname.replace(/^\/api\/tmdb\//, '');

  if (!tmdbPath || !ALLOWED_TMDB_PATH.test(tmdbPath) || tmdbPath.includes('..')) {
    return new Response(JSON.stringify({ error: 'Rota do TMDB não autorizada.' }), {
      status: 400,
      headers: { ...SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }

  const token = Netlify.env.get('TMDB_READ_ACCESS_TOKEN');
  const apiKey = Netlify.env.get('TMDB_API_KEY');

  if (!token && !apiKey) {
    return new Response(
      JSON.stringify({
        configured: false,
        error: 'As credenciais do TMDB não estão configuradas no servidor.',
      }),
      {
        status: 503,
        headers: { ...SECURITY_HEADERS, 'Cache-Control': 'no-store' },
      }
    );
  }

  const target = new URL(`https://api.themoviedb.org/3/${tmdbPath}`);
  incomingUrl.searchParams.forEach((value, key) => {
    if (key.toLowerCase() !== 'api_key') {
      target.searchParams.set(key, value);
    }
  });

  if (!target.searchParams.has('language')) {
    target.searchParams.set('language', 'pt-BR');
  }
  if (!target.searchParams.has('region') && !tmdbPath.startsWith('person/')) {
    target.searchParams.set('region', 'BR');
  }
  if (!token && apiKey) {
    target.searchParams.set('api_key', apiKey);
  }

  try {
    const upstreamHeaders: Record<string, string> = { Accept: 'application/json' };
    if (token) {
      upstreamHeaders.Authorization = `Bearer ${token}`;
    }

    const upstream = await fetch(target.toString(), {
      method: 'GET',
      headers: upstreamHeaders,
    });

    const payload = await upstream.text();
    return new Response(payload, {
      status: upstream.status,
      headers: {
        ...SECURITY_HEADERS,
        'Cache-Control': upstream.ok
          ? 'public, max-age=300, stale-while-revalidate=900'
          : 'no-store',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Falha de comunicação com o TMDB.' }), {
      status: 502,
      headers: { ...SECURITY_HEADERS, 'Cache-Control': 'no-store' },
    });
  }
};

export const config: Config = {
  path: '/api/tmdb/*',
  method: 'GET',
  rateLimit: {
    action: 'rate_limit',
    aggregateBy: ['ip', 'domain'],
    windowLimit: 120,
    windowSize: 60,
  } as Config['rateLimit'],
};
