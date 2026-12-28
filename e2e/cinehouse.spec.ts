import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'e2e', 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function loginAs(page: Page, role: 'admin' | 'member') {
  await page.goto('/login');
  await page.getByRole('button', { name: role === 'admin' ? 'Preencher Admin' : 'Preencher Familiar' }).click();
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/perfis/);
}

test('fluxo completo CineHouse: login, perfis, PIN, isolamento, pesquisa, detalhes, player, retomada e admin', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });

  // 1. Login & Recuperação de senha
  await page.goto('/login');
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
  await expect(page.getByRole('dialog', { name: 'Recuperar senha' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar' }).click();

  await loginAs(page, 'admin');
  await expect(page.getByRole('heading', { name: 'Quem está assistindo?' })).toBeVisible();

  // 2. Criar perfil protegido por PIN e testar desbloqueio
  await page.getByRole('button', { name: 'Adicionar perfil' }).click();
  await page.getByLabel('Nome do perfil').fill('Visitante');
  await page.getByPlaceholder('Definir PIN (opcional)').fill('2580');
  await page.getByRole('button', { name: 'Salvar perfil' }).click();
  await expect(page.getByRole('button', { name: /Visitante/ })).toBeVisible();

  await page.getByRole('button', { name: /Visitante/ }).click();
  await expect(page.getByRole('dialog', { name: 'PIN do perfil Visitante' })).toBeVisible();
  await page.getByRole('textbox', { name: 'PIN do perfil' }).fill('1111');
  await page.getByRole('button', { name: 'Desbloquear' }).click();
  await expect(page.getByRole('alert')).toContainText('PIN incorreto');
  await page.getByRole('textbox', { name: 'PIN do perfil' }).fill('2580');
  await page.getByRole('button', { name: 'Desbloquear' }).click();
  await expect(page).toHaveURL(/\/$/);

  // 3. Troca rápida de perfil para Pedro e inspeção da Home
  await page.getByRole('button', { name: 'Menu do perfil' }).click();
  await page.getByRole('menuitem', { name: 'Trocar de perfil' }).click();
  await page.getByRole('button', { name: 'Pedro' }).click();
  await expect(page.getByRole('heading', { name: 'Em alta hoje' })).toBeVisible();
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-home.png'), fullPage: false });

  // 4. Favoritos e isolamento entre perfis (Pedro adiciona, Kids não vê)
  await page.goto('/detalhes/movie/10378');
  await expect(page.getByRole('heading', { name: 'Big Buck Bunny' })).toBeVisible();
  await page.getByRole('button', { name: 'Minha lista' }).click();
  await page.goto('/minha-lista');
  await expect(page.getByRole('heading', { name: 'Big Buck Bunny' })).toBeVisible();

  // 5. Reprodução de vídeo real autorizado + salvamento de progresso + retomada
  await page.goto('/assistir/movie/10378');
  const video = page.locator('video');
  await expect(video).toBeVisible();

  // Aguarda metadados do MP4 local e avança o tempo para validar frame real + salvamento
  await page.evaluate(async () => {
    const v = document.querySelector('video');
    if (v) {
      if (v.readyState < 1) {
        await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
      }
      v.currentTime = Math.min(5, Math.max(4, (v.duration || 10) * 0.45));
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
    }
  });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-player.png') });
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(page).toHaveURL(/\/detalhes\/movie\/10378/);

  await page.goto('/assistir/movie/10378');
  await expect(page.getByRole('dialog', { name: 'Continuar de onde parou?' })).toBeVisible();
  await page.getByRole('button', { name: 'Assistir do início' }).click();
  await expect(page.locator('video')).toBeVisible();

  // 6. Estado honesto quando NÃO há fonte disponível
  await page.goto('/detalhes/movie/900102');
  await expect(page.getByText(/Indisponível para reprodução/i)).toBeVisible();

  // 7. Série: seleção de temporada e episódios
  await page.goto('/detalhes/tv/901001');
  await expect(page.getByRole('heading', { name: 'Episódios' })).toBeVisible();
  await page.getByLabel('Selecionar temporada').selectOption('2');
  await expect(page.getByText('Arquivos do Amanhã')).toBeVisible();

  // 8. Pesquisa em tempo real (sem acentos) e filtros
  await page.goto('/pesquisa');
  await page.getByLabel('Pesquisar filmes, séries ou atores').fill('laboratorio');
  await page.waitForTimeout(450);
  await expect(page.getByText('Laboratório Aberto')).toBeVisible();

  // 9. Isolamento: troca para Kids não vê favoritos de Pedro nem terror
  await page.getByRole('button', { name: 'Menu do perfil' }).click();
  await page.getByRole('menuitem', { name: 'Trocar de perfil' }).click();
  await page.getByRole('button', { name: /Kids/ }).click();
  await page.goto('/minha-lista');
  await expect(page.getByText('Sua lista ainda está vazia')).toBeVisible();

  // 10. Painel administrativo
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Painel Administrativo' })).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-admin.png') });
  await page.getByRole('button', { name: 'Importar CSV/JSON' }).click();
  await page.getByRole('button', { name: 'Validar e visualizar prévia' }).click();
  await expect(page.getByText('Linha 2: Válida')).toBeVisible();
  await page.getByRole('button', { name: 'Plataforma' }).click();
  await page.getByLabel('Nome da plataforma').fill('CineHouse Família');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page).toHaveTitle(/CineHouse Família/);

  // 11. Logout
  await page.getByRole('button', { name: 'Menu do perfil' }).click();
  await page.getByRole('menuitem', { name: 'Sair da conta' }).click();
  await expect(page).toHaveURL(/\/login/);

  // 12. Membro comum não acessa /admin
  await loginAs(page, 'member');
  await page.getByRole('button', { name: 'Pedro' }).click();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
});

test('PWA manifest, service worker e responsividade nas 8 resoluções obrigatórias', async ({ page }) => {
  // Verifica manifest.webmanifest na build de produção
  const manifestRes = await page.request.get('/manifest.webmanifest');
  expect(manifestRes.ok()).toBe(true);
  const manifest = await manifestRes.json();
  expect(manifest.name).toBe('CineHouse');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

  const swRes = await page.request.get('/sw.js');
  expect(swRes.ok()).toBe(true);

  await loginAs(page, 'admin');
  await page.getByRole('button', { name: 'Pedro' }).click();
  await expect(page.getByRole('heading', { name: 'Em alta hoje' })).toBeVisible();

  const swRegistered = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.getRegistration();
    return Boolean(reg || navigator.serviceWorker.controller);
  });
  expect(swRegistered, 'Service Worker deve estar disponível/registrado em http://localhost:4173').toBe(true);

  const resolutions = [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 412, height: 915 },
    { width: 768, height: 1024 },
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1440 },
    { width: 3840, height: 2160 },
  ];

  for (const vp of resolutions) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(180);
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasOverflow, `Overflow horizontal detectado em ${vp.width}x${vp.height}`).toBe(false);

    if (vp.width === 390) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-home.png'), fullPage: false });
    }
  }
});
