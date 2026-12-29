import { expect, test } from '@playwright/test';
import { semProblemas } from './apoio';

test('tela de entrada: mostrar a senha, avisos de erro e troca de idioma', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('button', { name: 'Direção', exact: true })).toBeVisible();
  await semProblemas(page);

  const senha = page.locator('#senha');
  await senha.fill('segredo');
  await expect(senha).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Mostrar' }).click();
  await expect(senha).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ocultar' }).click();
  await expect(senha).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Informe seu e-mail ou nome de usuário.')).toBeVisible();
  await expect(page.locator('#email')).toBeFocused();
  await page.locator('#email').fill('ninguem@exemplo.com');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await semProblemas(page);

  // Nenhum nome de cargo passa da borda do botão, em nenhum idioma.
  for (const idioma of ['English', 'Español', 'Português']) {
    await page.getByRole('button', { name: idioma }).click();
    await expect(page.getByRole('button', { name: idioma })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const passou = await page
      .locator('.cargos button')
      .evaluateAll((bs) => bs.filter((b) => b.scrollWidth > b.clientWidth).length);
    expect(passou, idioma).toBe(0);
  }
});

test('tela de entrada no tema escuro', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('button', { name: 'Direção', exact: true })).toBeVisible();
  await page.evaluate(() => document.documentElement.classList.add('escuro'));
  await semProblemas(page);
});
