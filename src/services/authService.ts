import { envConfig } from '@/config/env';
import { getSupabaseClient, setRememberMePreference } from '@/lib/supabase';
import {
  createId,
  ensureDemoPasswordHashes,
  hashDemoSecret,
  readDemoDb,
  writeDemoDb,
} from '@/services/storage/localDb';
import type { AuthUser } from '@/types/auth';
import type { UserRole } from '@/types/database';
import { isValidEmail, sha256Hex } from '@/utils/security';

const DEMO_SESSION_KEY = 'cinehouse_demo_session';

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login') || lower.includes('invalid credentials')) {
    return 'E-mail ou senha incorretos. Verifique os dados e tente novamente.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu endereço de e-mail antes de acessar.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes.';
  }
  return message || 'Não foi possível concluir a autenticação.';
}

async function hydrateSupabaseUser(userId: string, email: string, createdAt: string): Promise<AuthUser> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase não configurado.');

  const [{ data: roleRow }, { data: membershipRow }] = await Promise.all([
    supabase.from('user_roles').select('role').eq('user_id', userId).maybeSingle(),
    supabase
      .from('household_members')
      .select('household_id, status, households(name)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle(),
  ]);

  let role: UserRole = roleRow?.role === 'admin' ? 'admin' : 'member';
  let householdId = (membershipRow?.household_id as string | undefined) ?? '';
  const nested = membershipRow?.households as { name?: string } | Array<{ name?: string }> | null | undefined;
  let householdName = Array.isArray(nested)
    ? nested[0]?.name ?? 'Minha Família'
    : nested?.name ?? 'Minha Família';

  // Se o usuário acabou de criar conta e ainda não possui família vinculada, cria automaticamente
  if (!householdId) {
    const { data: ensuredId } = await supabase.rpc('ensure_user_household', {
      p_household_name: 'Minha Família',
    });
    if (ensuredId) {
      householdId = String(ensuredId);
      householdName = 'Minha Família';
    }
    const { data: refreshedRole } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();
    if (refreshedRole?.role === 'admin') role = 'admin';
  }

  return {
    id: userId,
    email,
    role,
    householdId,
    householdName,
    createdAt,
    isDemo: false,
  };
}

export const authService = {
  async getCurrentSession(): Promise<AuthUser | null> {
    if (envConfig.isDemoMode) {
      await ensureDemoPasswordHashes();
      try {
        const storedId =
          window.localStorage.getItem(DEMO_SESSION_KEY) ??
          window.sessionStorage.getItem(DEMO_SESSION_KEY);
        if (!storedId) return null;
        const db = readDemoDb();
        const found = db.users.find((u) => u.id === storedId);
        if (!found) return null;
        const membership = db.members.find((m) => m.userId === found.id);
        if (membership && membership.status === 'revoked') return null;
        return {
          id: found.id,
          email: found.email,
          role: found.role,
          householdId: found.householdId,
          householdName: found.householdName,
          createdAt: found.createdAt,
          isDemo: true,
        };
      } catch {
        return null;
      }
    }

    const supabase = getSupabaseClient();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) return null;
    const u = data.session.user;
    return hydrateSupabaseUser(u.id, u.email ?? '', u.created_at);
  },

  async login(email: string, password: string, rememberMe: boolean): Promise<AuthUser> {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Informe um endereço de e-mail válido.');
    }
    if (!password || password.length < 6) {
      throw new Error('A senha deve ter pelo menos 6 caracteres.');
    }

    setRememberMePreference(rememberMe);

    if (envConfig.isDemoMode) {
      const db = await ensureDemoPasswordHashes();
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
      const hashed = await hashDemoSecret(password);
      if (!user || user.passwordHash !== hashed) {
        throw new Error('E-mail ou senha incorretos.');
      }
      const member = db.members.find((m) => m.userId === user.id);
      if (member?.status === 'revoked') {
        throw new Error('Este acesso foi revogado pelo administrador.');
      }
      try {
        if (rememberMe) {
          window.localStorage.setItem(DEMO_SESSION_KEY, user.id);
          window.sessionStorage.removeItem(DEMO_SESSION_KEY);
        } else {
          window.sessionStorage.setItem(DEMO_SESSION_KEY, user.id);
          window.localStorage.removeItem(DEMO_SESSION_KEY);
        }
      } catch {
        // ignora
      }
      return {
        id: user.id,
        email: user.email,
        role: user.role,
        householdId: user.householdId,
        householdName: user.householdName,
        createdAt: user.createdAt,
        isDemo: true,
      };
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Serviço de autenticação indisponível.');

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data.user) {
      throw new Error(translateAuthError(error?.message ?? ''));
    }

    return hydrateSupabaseUser(data.user.id, data.user.email ?? cleanEmail, data.user.created_at);
  },

  async register(
    email: string,
    password: string,
    householdName = 'Minha Família'
  ): Promise<{ user: AuthUser | null; needsEmailConfirmation: boolean }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Informe um endereço de e-mail válido.');
    }
    if (!password || password.length < 8) {
      throw new Error('A senha deve ter pelo menos 8 caracteres.');
    }

    if (envConfig.isDemoMode) {
      const db = await ensureDemoPasswordHashes();
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        throw new Error('Já existe uma conta com este e-mail.');
      }
      const now = new Date().toISOString();
      const userId = createId('demo-user');
      const householdId = createId('demo-hh');
      const hhName = householdName.trim() || 'Minha Família';
      db.users.push({
        id: userId,
        email: cleanEmail,
        role: 'member',
        householdId,
        householdName: hhName,
        createdAt: now,
        isDemo: true,
        passwordHash: await hashDemoSecret(password),
      });
      db.members.push({
        id: createId('mem'),
        householdId,
        userId,
        email: cleanEmail,
        memberRole: 'owner',
        platformRole: 'member',
        status: 'active',
        joinedAt: now,
      });
      db.profiles.push({
        id: createId('profile'),
        householdId,
        name: 'Principal',
        avatarId: 'cinema-red',
        isKids: false,
        maturityLimit: '18',
        hasPin: false,
        createdAt: now,
        updatedAt: now,
      });
      writeDemoDb(db);
      const user = await this.login(cleanEmail, password, true);
      return { user, needsEmailConfirmation: false };
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Serviço de autenticação indisponível.');

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) {
      throw new Error(translateAuthError(error.message));
    }

    if (!data.session || !data.user) {
      return { user: null, needsEmailConfirmation: true };
    }

    await supabase.rpc('ensure_user_household', {
      p_household_name: householdName.trim() || 'Minha Família',
    });

    const user = await hydrateSupabaseUser(
      data.user.id,
      data.user.email ?? cleanEmail,
      data.user.created_at
    );
    return { user, needsEmailConfirmation: false };
  },

  async logout(): Promise<void> {
    if (envConfig.isDemoMode) {
      try {
        window.localStorage.removeItem(DEMO_SESSION_KEY);
        window.sessionStorage.removeItem(DEMO_SESSION_KEY);
      } catch {
        // ignora
      }
      return;
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  },

  async requestPasswordReset(email: string): Promise<string> {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Informe um e-mail válido para recuperar a senha.');
    }

    if (envConfig.isDemoMode) {
      return 'No Modo Demonstração, nenhum e-mail real é enviado. Use as credenciais locais exibidas na tela de login.';
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Serviço indisponível.');

    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
    return 'Se o e-mail estiver cadastrado, enviamos as instruções de recuperação.';
  },

  async updatePassword(newPassword: string): Promise<void> {
    if (newPassword.length < 8) {
      throw new Error('A nova senha deve ter pelo menos 8 caracteres.');
    }

    if (envConfig.isDemoMode) {
      const current = await this.getCurrentSession();
      if (!current) throw new Error('Você precisa estar conectado.');
      const db = readDemoDb();
      const target = db.users.find((u) => u.id === current.id);
      if (!target) throw new Error('Conta não encontrada.');
      target.passwordHash = await hashDemoSecret(newPassword);
      writeDemoDb(db);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Serviço indisponível.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(translateAuthError(error.message));
  },

  async validateInvitation(token: string): Promise<{ valid: boolean; email?: string; householdName?: string; error?: string }> {
    const clean = token.trim();
    if (!clean || clean.length < 12) {
      return { valid: false, error: 'Link de convite inválido.' };
    }
    const tokenHash = await sha256Hex(clean);

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const inv = db.invitations.find((i) => i.tokenHash === tokenHash);
      if (!inv || inv.status !== 'pending' || new Date(inv.expiresAt).getTime() <= Date.now()) {
        return { valid: false, error: 'Convite inválido, já utilizado ou expirado.' };
      }
      return { valid: true, email: inv.email, householdName: 'Família Demo' };
    }

    const supabase = getSupabaseClient();
    if (!supabase) return { valid: false, error: 'Servidor não configurado.' };

    const { data, error } = await supabase.rpc('validate_invitation_token', {
      p_token_hash: tokenHash,
    });
    if (error || !data) {
      return { valid: false, error: 'Não foi possível validar o convite.' };
    }
    return {
      valid: Boolean(data.valid),
      email: data.email,
      householdName: data.household_name,
      error: data.error,
    };
  },

  async acceptInvitation(token: string, email: string, password: string): Promise<AuthUser> {
    if (password.length < 8) {
      throw new Error('Escolha uma senha com pelo menos 8 caracteres.');
    }
    const validation = await this.validateInvitation(token);
    if (!validation.valid) {
      throw new Error(validation.error ?? 'Convite inválido.');
    }
    if (validation.email && validation.email.toLowerCase() !== email.trim().toLowerCase()) {
      throw new Error('Este convite pertence a outro endereço de e-mail.');
    }

    const tokenHash = await sha256Hex(token.trim());

    if (envConfig.isDemoMode) {
      const db = readDemoDb();
      const inv = db.invitations.find((i) => i.tokenHash === tokenHash);
      if (!inv) throw new Error('Convite não encontrado.');
      const now = new Date().toISOString();
      const userId = createId('demo-user');
      const userEmail = inv.email.toLowerCase();
      db.users.push({
        id: userId,
        email: userEmail,
        role: 'member',
        householdId: inv.householdId,
        householdName: 'Família Demo',
        createdAt: now,
        isDemo: true,
        passwordHash: await hashDemoSecret(password),
      });
      db.members.push({
        id: createId('mem'),
        householdId: inv.householdId,
        userId,
        email: userEmail,
        memberRole: 'member',
        platformRole: 'member',
        status: 'active',
        joinedAt: now,
      });
      inv.status = 'accepted';
      writeDemoDb(db);
      return this.login(userEmail, password, true);
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      throw new Error(translateAuthError(error?.message ?? ''));
    }

    const { error: rpcError } = await supabase.rpc('accept_invitation_token', {
      p_token_hash: tokenHash,
    });
    if (rpcError) {
      throw new Error(rpcError.message || 'Não foi possível vincular sua conta ao convite.');
    }
    return hydrateSupabaseUser(data.user.id, data.user.email ?? email, data.user.created_at);
  },
};
