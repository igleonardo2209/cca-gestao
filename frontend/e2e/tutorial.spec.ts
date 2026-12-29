import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

/** Recarregar antes de a escolha ser gravada mostraria o tutorial de novo. */
const gravado = (page: Page) =>
  page.waitForFunction(() =>
    Object.values(localStorage).some((v) => v.includes('"tutorialVisto":true')),
  );

test.describe('primeira entrada', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('aparece sozinho, percorre tudo e não volta a aparecer', async ({ page }) => {
    await page.goto('/entrar');
    await page.getByRole('button', { name: 'Professor', exact: true }).click();
    const janela = page.getByRole('dialog', { name: 'Tutorial' });
    await expect(janela.getByRole('heading', { name: 'Boas-vindas, Daniel' })).toBeVisible();
    await expect(janela.getByText('Passo 1 de 9')).toBeVisible();
    await semProblemas(page);
    await janela.getByRole('button', { name: 'Próximo' }).click();
    await expect(janela.getByRole('heading', { name: 'Como se orientar' })).toBeFocused();
    await janela.getByRole('button', { name: 'Voltar' }).click();
    for (let i = 0; i < 8; i++) {
      await janela.getByRole('button', { name: 'Próximo' }).click();
      const sobra = await janela
        .locator('mat-dialog-content')
        .evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(sobra, `passo ${i + 2}`).toBeLessThanOrEqual(0);
    }
    await expect(janela.getByText('Administração')).toHaveCount(0);
    await janela.getByRole('button', { name: 'Começar a usar' }).click();
    await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
    await gravado(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
    await expect(janela).toHaveCount(0);
  });

  test('pular também conta como visto', async ({ page }) => {
    await page.goto('/entrar');
    await page.getByRole('button', { name: 'Direção', exact: true }).click();
    await page.getByRole('button', { name: 'Pular tutorial' }).click();
    await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
    await gravado(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test('rever pelo menu, ir a um assunto e abrir a tela', async ({ page, isMobile }) => {
  await entrarComo(page, 'Direção');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  if (isMobile) await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.getByRole('button', { name: 'Central de ajuda' }).click();
  const janela = page.getByRole('dialog', { name: 'Tutorial' });
  await janela
    .getByLabel('Ir para o assunto')
    .selectOption({ label: '10. Documentos e relatórios' });
  await expect(janela.getByText(/saem em PDF ou Excel/)).toBeVisible();
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Abrir esta tela' }).click();
  await expect(page).toHaveURL(/documentos/);
  await page.getByRole('button', { name: /Helena Prado/ }).click();
  await page.getByRole('menuitem', { name: 'Central de ajuda' }).click();
  await expect(janela.getByRole('heading', { name: /Boas-vindas/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(janela).toHaveCount(0);
});
