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

test('com dezenas de turmas, os gráficos param em cinco barras e abrem no "Ver mais"', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  for (const nome of [
    'Alunos por turma',
    'Médias por turma',
    'Desempenho por critério',
    'Ocupação das turmas',
  ]) {
    const cartao = page.locator('cca-cartao-grafico', {
      has: page.getByRole('heading', { name: nome }),
    });
    const tela = cartao.locator('.tela');
    const altura = async () => (await tela.boundingBox())!.height;
    const mais = cartao.getByRole('button', { name: /^Ver mais/ });
    await expect(mais).toHaveAttribute('aria-expanded', 'false');
    const total = await cartao.locator('tbody tr a, tbody tr th:not(:has(a))').count();
    expect(total, nome).toBeGreaterThan(5);
    const fechado = await altura();
    expect(fechado, nome).toBeLessThan(240);
    await mais.click();
    await expect.poll(altura, nome).toBeGreaterThan(fechado);
    await cartao.getByRole('button', { name: /^Ver menos/ }).click();
    await expect.poll(altura, nome).toBe(fechado);
    await expect(tela).toBeInViewport();
  }

  // Aberto, uma barra que estava escondida leva à turma certa, e o cartão ao lado não estica.
  const turmas = page.locator('cca-cartao-grafico', { hasText: 'Alunos por turma' });
  await turmas.getByRole('button', { name: /^Ver mais/ }).click();
  await semProblemas(page);
  const linhas = turmas.locator('tbody tr');
  const decima = await linhas.nth(9).locator('a').getAttribute('href');
  const vizinho = page.locator('cca-cartao-grafico', { hasText: 'Frequência por período' });
  expect((await vizinho.locator('section').boundingBox())!.height).toBeLessThan(700);
  const caixa = (await turmas.locator('.tela').boundingBox())!;
  await turmas
    .locator('.tela')
    .click({
      position: {
        x: caixa.width * 0.44 + 6,
        y: ((caixa.height - 4) / (await linhas.count())) * 9.5,
      },
    });
  await expect(page).toHaveURL(new RegExp(`${decima}$`));
});
