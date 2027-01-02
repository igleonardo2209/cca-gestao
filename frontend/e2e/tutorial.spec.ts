import { expect, Locator, Page, test } from '@playwright/test';
import { entrarComo, semProblemas, SAUDACAO } from './apoio';

/** Recarregar antes de a escolha ser gravada mostraria o tutorial de novo. */
const gravado = (page: Page) =>
  page.waitForFunction(() =>
    Object.values(localStorage).some((v) => v.includes('"tutorialVisto":true')),
  );

/** Confere a parada atual: destaca um item de verdade, à vista, e o balão não o cobre. */
async function conferirParada(page: Page, janela: Locator, n: number, total: number) {
  await expect(janela.getByText(`Passo ${n} de ${total}`)).toBeVisible();
  await expect(janela.getByRole('heading')).toBeFocused();
  // Lê os dois no mesmo instante, depois que a tela por trás para de se mexer.
  const medir = () =>
    page.evaluate(() =>
      ['.foco', '.balao'].map((s) => {
        const r = document.querySelector(s)?.getBoundingClientRect();
        return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
      }),
    );
  let caixas = await medir();
  await expect
    .poll(
      async () => {
        const antes = JSON.stringify(caixas);
        caixas = await medir();
        return !!caixas[0] && JSON.stringify(caixas) === antes;
      },
      { intervals: [130] },
    )
    .toBe(true);
  const nome = `parada ${n}: ${await janela.locator('p').innerText()}`;
  const [f, b] = caixas.map((c) => c!);
  const tela = page.viewportSize()!;
  expect(Math.min(f.width, f.height), nome).toBeGreaterThan(24);
  for (const c of [f, b]) {
    expect(c.x, nome).toBeGreaterThanOrEqual(0);
    expect(c.y, nome).toBeGreaterThanOrEqual(0);
    expect(c.x + c.width, nome).toBeLessThanOrEqual(tela.width);
    expect(c.y + c.height, nome).toBeLessThanOrEqual(tela.height);
  }
  const cobre =
    f.x < b.x + b.width && b.x < f.x + f.width && f.y < b.y + b.height && b.y < f.y + f.height;
  expect(cobre, `${nome} (balão sobre o destaque)`).toBe(false);
  // Sem achar o item, o passeio destaca o título da tela: aqui isso é erro.
  const titulo = await page.locator('main h1').boundingBox();
  const noTitulo =
    !!titulo &&
    f.y <= titulo.y &&
    f.y + f.height >= titulo.y + titulo.height &&
    f.x <= titulo.x &&
    f.x + f.width > titulo.x;
  expect(noTitulo, `${nome} (item não encontrado)`).toBe(false);
}

test.describe('primeira entrada', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  // Sem exemplos: o passeio precisa funcionar também antes do primeiro aluno.
  for (const cargo of ['Professor', 'Direção', 'Secretaria', 'Coordenação'])
    test(`passeio completo: ${cargo}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto('/entrar');
      await page.getByRole('button', { name: cargo, exact: true }).click();
      const janela = page.getByRole('dialog', { name: 'Tutorial' });
      await expect(janela.getByRole('heading', { name: /^Boas-vindas/ })).toBeFocused();
      await expect(janela.getByRole('button', { name: 'Explicar esta tela' })).toHaveCount(0);
      await semProblemas(page);
      await janela.getByRole('button', { name: 'Começar o passeio' }).click();
      const total = Number((await janela.getByText(/^Passo 1 de/).innerText()).split(' ')[3]);
      for (let n = 1; n <= total; n++) {
        await conferirParada(page, janela, n, total);
        if (n === 1) await semProblemas(page);
        await janela
          .getByRole('button', { name: n < total ? 'Próximo' : 'Começar a usar' })
          .click();
      }
      await expect(janela).toHaveCount(0);
      await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
      await gravado(page);
      await page.reload();
      await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
      await expect(janela).toHaveCount(0);
    });

  test('pular também conta como visto', async ({ page }) => {
    await page.goto('/entrar');
    await page.getByRole('button', { name: 'Direção', exact: true }).click();
    await page.getByRole('button', { name: 'Pular tutorial' }).click();
    await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
    await gravado(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test('explicar a tela atual, ir a um assunto e ficar nele', async ({ page, isMobile }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/turmas');
  if (isMobile) await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.getByRole('button', { name: 'Central de ajuda' }).click();
  const janela = page.getByRole('dialog', { name: 'Tutorial' });
  await janela.getByRole('button', { name: 'Explicar esta tela' }).click();
  await expect(janela.getByText(/monta uma turma nova/)).toBeVisible();
  // Tocar no item destacado também avança, sem acionar o botão de verdade.
  await page.locator('.foco').click();
  await expect(janela.getByText(/Toque na turma para ver os alunos/)).toBeVisible();
  await expect(page).toHaveURL(/turmas$/);
  await page.keyboard.press('ArrowLeft');
  await expect(janela.getByText(/monta uma turma nova/)).toBeVisible();

  // Cada texto fala do quadro certo, mesmo com dois quadros parecidos na tela.
  await janela.getByRole('button', { name: 'Assuntos' }).click();
  await janela.getByRole('button', { name: 'Planejamento de aulas' }).click();
  await janela.getByRole('button', { name: 'Próximo' }).click();
  await expect(janela.getByText(/As aulas da semana/)).toBeVisible();
  await expect
    .poll(async () => {
      const f = await page.locator('.foco').boundingBox();
      const h = await page
        .getByRole('heading', { name: /^Semana de/, includeHidden: true })
        .boundingBox();
      return !!f && !!h && h.y >= f.y && h.y < f.y + f.height;
    })
    .toBe(true);

  // O passo dos números destaca os números, e não o cartão de solicitações, que vem antes.
  await janela.getByRole('button', { name: 'Assuntos' }).click();
  await janela.getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(janela.getByText(/Os números da escola/)).toBeVisible();
  await expect
    .poll(async () => {
      const f = await page.locator('.foco').boundingBox();
      const c = await page.locator('cca-cartao-solicitacoes').boundingBox();
      return !!f && !!c && f.y >= c.y + c.height - 8;
    })
    .toBe(true);

  await janela.getByRole('button', { name: 'Assuntos' }).click();
  await janela.getByRole('button', { name: 'Documentos e relatórios' }).click();
  await expect(janela.getByText(/emite declarações/)).toBeVisible();
  await janela.getByRole('button', { name: 'Pular tutorial' }).click();
  await expect(janela).toHaveCount(0);
  await expect(page).toHaveURL(/documentos/);

  await page.getByRole('button', { name: /Helena Prado/ }).click();
  await page.getByRole('menuitem', { name: 'Central de ajuda' }).click();
  await expect(janela.getByRole('heading', { name: /Boas-vindas/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(janela).toHaveCount(0);
});
