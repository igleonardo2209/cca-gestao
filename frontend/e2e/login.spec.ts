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

test('tema e idioma escolhidos na entrada continuam depois de entrar', async ({ page }) => {
  const html = page.locator('html');
  await page.goto('/entrar');
  await expect(page.getByRole('button', { name: 'Direção', exact: true })).toBeVisible();
  await expect(html).not.toHaveClass(/escuro/);
  await page.getByRole('button', { name: 'Usar tema escuro' }).click();
  await expect(html).toHaveClass(/escuro/);
  await semProblemas(page);
  await page.reload();
  await expect(html).toHaveClass(/escuro/);
  await page.getByRole('button', { name: 'Usar tema claro' }).click();
  await expect(html).not.toHaveClass(/escuro/);

  await page.getByRole('button', { name: 'Usar tema escuro' }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Management', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(html).toHaveClass(/escuro/);
  await expect(html).toHaveAttribute('lang', 'en');
  // Ficou guardado na conta, e não só nesta página.
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.entries(localStorage).some(
          ([k, v]) =>
            k !== 'cca.preferencias' &&
            v.includes('"tema":"escuro"') &&
            v.includes('"idioma":"en"'),
        ),
      ),
    )
    .toBe(true);
  await page.reload();
  await expect(html).toHaveClass(/escuro/);
});
