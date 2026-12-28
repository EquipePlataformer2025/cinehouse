import { describe, expect, it } from 'vitest';
import { AUTHORIZED_CATALOG_ITEMS } from '@/data/authorizedCatalog';
import { authService } from '@/services/authService';
import { adminService } from '@/services/adminService';
import { profileService } from '@/services/profileService';
import { filterForProfile } from '@/services/tmdbService';

describe('autenticação, perfis, PIN e filtro infantil', () => {
  it('autentica admin local, cria perfil com PIN e bloqueia PIN incorreto', async () => {
    const user = await authService.login('admin@cinehouse.local', 'CineHouse2026!', true);
    expect(user.role).toBe('admin');

    const created = await profileService.createProfile({
      householdId: user.householdId,
      name: 'Sala',
      avatarId: 'cinema-red',
      isKids: false,
      maturityLimit: '18',
      pin: '4321',
    });
    expect(created.hasPin).toBe(true);

    const wrong = await profileService.verifyPin(created.id, '0000');
    expect(wrong.valid).toBe(false);
    expect(wrong.remainingAttempts).toBe(4);

    const ok = await profileService.verifyPin(created.id, '4321');
    expect(ok.valid).toBe(true);
  });

  it('filtra conteúdo adulto/terror para perfil infantil', async () => {
    const profiles = await profileService.listProfiles('demo-household-family');
    const kids = profiles.find((p) => p.isKids)!;
    const filtered = filterForProfile(AUTHORIZED_CATALOG_ITEMS, kids);
    expect(filtered.some((i) => i.genreIds.includes(27))).toBe(false);
    expect(filtered.some((i) => i.certification === '18')).toBe(false);
    expect(filtered.some((i) => i.title === 'Big Buck Bunny')).toBe(true);
  });

  it('cria e valida convite familiar restrito (role member)', async () => {
    const inv = await adminService.createInvitation('demo-household-family', 'convidado@familia.com');
    expect(inv.inviteUrl).toContain('/convite?token=');
    const token = new URL(inv.inviteUrl!).searchParams.get('token')!;
    const validation = await authService.validateInvitation(token);
    expect(validation.valid).toBe(true);
    expect(validation.email).toBe('convidado@familia.com');
  });
});
