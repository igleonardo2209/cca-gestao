import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

// Como o link da equipe abre: as turmas da escola e uma turma de teste por livro.
test.use({
  storageState: async ({ baseURL }, use) =>
    use({
      cookies: [],
      origins: [{ origin: baseURL!, localStorage: [{ name: 'CCA_TUTORIAL_VISTO', value: '1' }] }],
    }),
});

test('direção vê uma turma de teste por livro, com notas, faltas e boletim', async ({ page }) => {
  test.slow();
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await entrarComo(page, 'Direção');
  await page.goto('/turmas');
  await expect(page.getByText('Resultados: 66')).toBeVisible();
  await page.getByLabel('Buscar', { exact: true }).fill('Teste');
  await expect(page.getByText('Resultados: 20')).toBeVisible();
  await semProblemas(page);
  await page.goto('/alunos');
  await expect(page.getByText('Resultados: 100')).toBeVisible();
  for (const tela of [
    '/',
    '/turmas/47',
    '/alunos/3',
    '/avaliacoes',
    '/avaliacoes/47',
    '/avaliacoes/47/boletim/3',
    '/frequencia',
    '/relatorios',
    '/ano-letivo',
    '/planejamento',
  ]) {
    await page.goto(tela);
    await expect(page.locator('main h1').first(), tela).toBeVisible();
    await expect(page.locator('cca-estado[tipo=erro]'), tela).toHaveCount(0);
    expect(await page.locator('main').innerText(), tela).not.toMatch(/NaN|undefined|Infinity/);
    await semProblemas(page);
  }
  expect(erros).toEqual([]);
});

test('professor encontra as próprias turmas de teste', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/turmas');
  await expect(page.getByText('Resultados: 18')).toBeVisible();
  await page.goto('/avaliacoes');
  await expect(page.getByText('Teste Interchange Intro').first()).toBeVisible();
});
