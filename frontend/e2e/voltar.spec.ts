import { expect, Page, test } from '@playwright/test';
import { entrarComo, SAUDACAO, semProblemas } from './apoio';

const botao = (page: Page) => page.getByRole('button', { name: 'Voltar para a página anterior' });
const titulo = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name });

test('volta para a página de onde a pessoa veio, com o filtro como estava', async ({ page }) => {
  await entrarComo(page, 'Direção');
  // Acabou de entrar: não há para onde voltar.
  await expect(botao(page)).toHaveCount(0);
  await page.goto('/turmas?situacao=ATIVA');
  await expect(titulo(page, 'Turmas')).toBeVisible();
  const endereco = page.url();
  await page.locator('main a[href^="/turmas/"]:not([href$="nova"])').first().click();
  await expect(page).toHaveURL(/\/turmas\/[^/?]+$/);
  const turma = page.url();
  await page.locator('main a[href^="/alunos/"]').first().click();
  await expect(page).toHaveURL(/\/alunos\/[^/?]+$/);
  await semProblemas(page);
  await botao(page).click();
  await expect(page).toHaveURL(turma);
  await botao(page).click();
  await expect(page).toHaveURL(endereco);
  await botao(page).click();
  await expect(titulo(page, SAUDACAO)).toBeVisible();
  await expect(botao(page)).toHaveCount(0);
});

test('quem abre um link direto sobe para a página do menu e depois para o início', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  await page.goto('/seguranca/lgpd/novo');
  await expect(botao(page)).toBeVisible();
  await botao(page).click();
  await expect(page).toHaveURL(/\/seguranca$/);
  await botao(page).click();
  await expect(titulo(page, SAUDACAO)).toBeVisible();
  await expect(botao(page)).toHaveCount(0);
});

test('fica acima do título, e no alto quando a página não tem um', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/turmas');
  const seta = (await botao(page).boundingBox())!;
  const texto = (await titulo(page, 'Turmas').boundingBox())!;
  expect(seta.y + seta.height).toBeLessThanOrEqual(texto.y);
  expect([seta.width, seta.height]).toEqual([44, 44]);
  // Um aluno que não existe: a página não abre, e mesmo assim dá para voltar.
  await page.goto('/alunos/99999');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(botao(page)).toHaveCount(1);
  await botao(page).click();
  await expect(titulo(page, 'Alunos')).toBeVisible();
});

test('com algo digitado, pergunta antes de sair', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/alunos');
  await page.locator('main a[href="/alunos/novo"]').first().click();
  await page.getByLabel('Nome completo').first().fill('Aluno de teste');
  await botao(page).click();
  await expect(page.locator('mat-dialog-container')).toBeVisible();
  await expect(page).toHaveURL(/\/alunos\/novo$/);
});

for (const cargo of ['Direção', 'Professor'] as const)
  test(`toda página do menu tem o botão: ${cargo}`, async ({ page }) => {
    await entrarComo(page, cargo);
    const abrir = page.getByRole('button', { name: 'Abrir menu' });
    const noCelular = page.viewportSize()!.width < 768;
    if (noCelular) await abrir.click();
    const nav = page.getByRole('navigation').first();
    const rotas = await nav
      .locator('a[href^="/"]')
      .evaluateAll((l) => [...new Set(l.map((a) => a.getAttribute('href')!))]);
    if (noCelular) await page.keyboard.press('Escape');
    const outras = rotas.filter((r) => r !== '/' && r !== '/dashboard');
    expect(outras.length).toBeGreaterThan(8);
    for (const rota of outras) {
      if (noCelular) await abrir.click();
      await page.getByRole('navigation').first().locator(`a[href="${rota}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(`${rota}([/?]|$)`));
      await expect(botao(page), rota).toBeInViewport();
    }
  });

test('a próxima pessoa não encontra o caminho de quem saiu', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/alunos');
  await expect(botao(page)).toBeVisible();
  await page.locator('header .usuario').click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await page.getByRole('button', { name: 'Professor', exact: true }).click();
  await expect(titulo(page, SAUDACAO)).toBeVisible();
  await expect(botao(page)).toHaveCount(0);
});
