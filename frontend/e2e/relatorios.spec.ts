import { expect, Page, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import readXlsxFile from 'read-excel-file/node';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2027-03-10T14:10:00')));

/** No celular os filtros começam fechados. */
const abrirFiltros = async (page: Page) => {
  const botao = page.locator('summary', { hasText: 'Filtros' });
  if (await botao.isVisible()) await botao.click();
};
/** No computador a página abre com a folha; no celular, com a tabela. */
const verTabela = (page: Page) => page.getByRole('button', { name: 'Tabela', exact: true }).click();

test('relatório: escolher, filtrar, ordenar e limpar', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/relatorios');
  await expect(page.locator('main section li')).toHaveCount(16);
  await page.getByRole('link', { name: /^Médias por aluno/ }).click();
  await expect(page.getByRole('heading', { name: 'Médias por aluno' })).toBeVisible();
  await verTabela(page);
  const linhas = page.locator('cca-tabela tbody tr');
  await expect(linhas.first()).toBeVisible();
  const todas = await linhas.count();
  await abrirFiltros(page);
  await page.getByLabel('Turma', { exact: true }).selectOption({ label: 'Intro Tarde' });
  await expect(linhas.first()).toContainText('Intro Tarde');
  await expect.poll(() => linhas.count()).toBeLessThan(todas);
  await page.getByLabel('Nome ou código do aluno').fill('ninguém assim');
  await page.getByLabel('Nome ou código do aluno').press('Enter');
  await expect(page.getByText('Nada encontrado com estes filtros.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Baixar Excel' })).toBeDisabled();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(linhas).toHaveCount(todas);
  await page.getByLabel('Resultado mínimo').fill('80');
  await page.getByLabel('Resultado máximo').fill('60');
  await page.getByLabel('Resultado máximo').press('Enter');
  await expect(page.getByText(/^Confira o intervalo/)).toBeVisible();
});

test('relatório em Excel traz as mesmas linhas, com números e datas de verdade', async ({
  page,
}) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/relatorios/faltas');
  await verTabela(page);
  await expect(page.locator('cca-tabela')).toBeVisible();
  await abrirFiltros(page);
  await page.getByLabel('Situação').selectOption({ label: 'Ausente' });
  await expect(page.locator('cca-tabela tbody tr').first()).toBeVisible();
  const faltas = Number(await page.locator('.numeros dd').first().textContent());
  const espera = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar Excel' }).click();
  const arquivo = await espera;
  expect(arquivo.suggestedFilename()).toBe('faltas-2027-03-10.xlsx');
  const [dados, sobre] = await readXlsxFile(readFileSync(await arquivo.path()));
  expect(dados.sheet).toBe('Dados');
  expect(dados.data[0].slice(0, 3)).toEqual(['Data', 'Código', 'Aluno']);
  expect(dados.data).toHaveLength(faltas + 1);
  expect(dados.data[1][0]).toBeInstanceOf(Date);
  expect(sobre.data.map((l) => l[0])).toContain('Período');
  expect(sobre.data).toContainEqual(['Situação', 'Ausente']);
});

test('folha tem o visual dos documentos e leva todas as linhas, em páginas numeradas', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/relatorios/notas');
  await page.getByRole('button', { name: 'Folha', exact: true }).click();
  const folhas = page.locator('cca-folha-relatorio .folha');
  await expect(folhas.first().getByRole('heading', { name: 'Notas por avaliação' })).toBeVisible();
  const n = await folhas.count();
  expect(n).toBeGreaterThan(1);
  await expect(folhas.last()).toContainText(`Página ${n} de ${n}`);
  for (const f of await folhas.all()) {
    await expect(f.locator('.canto')).toHaveCount(2);
    await expect(f.locator('thead')).toHaveCount(1);
    // Nenhuma linha passa do espaço da página.
    const sobra = await f.locator('.corpo').evaluate((c) => {
      const t = c.querySelector('table')!;
      return c.getBoundingClientRect().bottom - t.getBoundingClientRect().bottom;
    });
    expect(sobra).toBeGreaterThanOrEqual(0);
  }
  const total = Number(await page.locator('.numeros dd').first().textContent());
  await expect(page.locator('cca-folha-relatorio tbody tr')).toHaveCount(total);
});

test('imprimir pela tabela também usa a folha, e só ela', async ({ page, browserName }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/relatorios/alunos');
  await verTabela(page);
  await expect(page.locator('cca-tabela tbody tr').first()).toBeVisible();
  await page.evaluate(() => (window.print = () => undefined));
  await page.getByRole('button', { name: 'Imprimir ou salvar em PDF' }).click();
  const folhas = await page.locator('cca-folha-relatorio .folha').count();
  await expect(page.locator('cca-tabela')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('cca-tabela')).toBeHidden();
  await expect(page.locator('cca-folha-relatorio h2')).toBeVisible();
  // O PDF tem uma página por folha: nada escorre para uma página a mais.
  expect(browserName).toBe('chromium');
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(folhas);
});

test('professor não abre relatórios', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/relatorios/alunos');
  await expect(page.locator('cca-folha-relatorio, cca-tabela')).toHaveCount(0);
});

for (const tema of ['claro', 'escuro'])
  test(`acessibilidade dos relatórios, tema ${tema}`, async ({ page }) => {
    await entrarComo(page, 'Direção');
    if (tema === 'escuro') await page.getByRole('button', { name: 'Usar tema escuro' }).click();
    for (const id of ['', '/historico', '/notas', '/professores', '/recuperacoes']) {
      await page.goto(`/relatorios${id}`);
      await expect(
        page.locator('main li, main tbody tr').filter({ visible: true }).first(),
      ).toBeVisible();
      await semProblemas(page);
    }
  });
