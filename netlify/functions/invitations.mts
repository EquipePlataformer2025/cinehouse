import type { Config, Context } from '@netlify/functions';
import crypto from 'node:crypto';

const JSON_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export default async (req: Request, _context: Context): Promise<Response> => {
  const supabaseUrl = Netlify.env.get('SUPABASE_URL') || Netlify.env.get('VITE_SUPABASE_URL');
  const anonKey = Netlify.env.get('VITE_SUPABASE_ANON_KEY');
  const serviceKey = Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const siteUrl = Netlify.env.get('SITE_URL') || new URL(req.url).origin;

  if (!supabaseUrl || !anonKey) {
    return new Response(
      JSON.stringify({
        error: 'Integração Supabase não configurada neste ambiente.',
      }),
      { status: 503, headers: JSON_HEADERS }
    );
  }

  const url = new URL(req.url);

  // GET /api/invitations/validate?token=...
  if (req.method === 'GET' && url.pathname.endsWith('/validate')) {
    const token = url.searchParams.get('token')?.trim();
    if (!token || token.length < 16) {
      return new Response(JSON.stringify({ valid: false, error: 'Token inválido.' }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }

    const tokenHash = sha256(token);
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/validate_invitation_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({ p_token_hash: tokenHash }),
    });

    const data = await rpcRes.json().catch(() => ({ valid: false }));
    return new Response(JSON.stringify(data), {
      status: rpcRes.ok ? 200 : 400,
      headers: JSON_HEADERS,
    });
  }

  // POST /api/invitations — cria convite (somente admin autenticado)
  if (req.method === 'POST') {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Sessão obrigatória.' }), {
        status: 401,
        headers: JSON_HEADERS,
      });
    }

    const body = (await req.json().catch(() => null)) as {
      email?: string;
      householdId?: string;
      expiresInDays?: number;
    } | null;

    const email = body?.email?.trim().toLowerCase() ?? '';
    const householdId = body?.householdId?.trim() ?? '';
    const expiresInDays = Math.min(Math.max(Number(body?.expiresInDays ?? 7), 1), 30);

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !householdId) {
      return new Response(JSON.stringify({ error: 'E-mail e família são obrigatórios.' }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }

    // Valida usuário e papel admin usando o JWT do chamador
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: authHeader, apikey: anonKey },
    });
    if (!userRes.ok) {
      return new Response(JSON.stringify({ error: 'Sessão inválida.' }), {
        status: 401,
        headers: JSON_HEADERS,
      });
    }
    const user = (await userRes.json()) as { id: string };

    const adminCheck = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
      method: 'POST',
      headers: { Authorization: authHeader, apikey: anonKey, 'Content-Type': 'application/json' },
      body: '{}',
    });
    const isAdmin = (await adminCheck.json().catch(() => false)) === true;
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Acesso restrito ao administrador.' }), {
        status: 403,
        headers: JSON_HEADERS,
      });
    }

    const rawToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

    const insertRes = await fetch(`${supabaseUrl}/rest/v1/invitations`, {
      method: 'POST',
      headers: {
        Authorization: serviceKey ? `Bearer ${serviceKey}` : authHeader,
        apikey: serviceKey || anonKey,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        household_id: householdId,
        email,
        token_hash: tokenHash,
        invited_by: user.id,
        status: 'pending',
        expires_at: expiresAt,
      }),
    });

    if (!insertRes.ok) {
      return new Response(JSON.stringify({ error: 'Não foi possível criar o convite.' }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }

    const [created] = (await insertRes.json()) as Array<{ id: string }>;
    return new Response(
      JSON.stringify({
        id: created?.id,
        email,
        expiresAt,
        inviteUrl: `${siteUrl.replace(/\/$/, '')}/convite?token=${encodeURIComponent(rawToken)}`,
      }),
      { status: 201, headers: JSON_HEADERS }
    );
  }

  return new Response(JSON.stringify({ error: 'Método não permitido.' }), {
    status: 405,
    headers: JSON_HEADERS,
  });
};

export const config: Config = {
  path: ['/api/invitations', '/api/invitations/*'],
  rateLimit: {
    action: 'rate_limit',
    aggregateBy: ['ip', 'domain'],
    windowLimit: 20,
    windowSize: 60,
  } as Config['rateLimit'],
};
