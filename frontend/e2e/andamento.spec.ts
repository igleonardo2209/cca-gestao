import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const HOJE = '2027-03-10';
const cartao = (page: Page, titulo: string) =>
  page.locator('section.cartao', { has: page.getByRole('heading', { name: titulo }) });

test.beforeEach(async ({ page }) => {
  // Quarta-feira, durante a aula da turma 1.
  await page.clock.setFixedTime(new Date(`${HOJE}T14:10:00`));
});

test('professor registra as páginas da aula, vê o andamento e muda a meta', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/turmas/1');
  const andamento = cartao(page, 'Andamento no livro');
  const texto = await andamento.locator('cca-barra-paginas').innerText();
  const feitas = Number(/(\d+) de 150 páginas/.exec(texto)![1]);
  expect(texto).toContain(`faltam ${150 - feitas}`);

  await page.goto(`/frequencia/1/${HOJE}`);
  await expect(page.getByText(`A turma parou na página ${feitas}.`)).toBeVisible();
  await expect(page.getByLabel('Da página')).toHaveValue(String(feitas + 1));
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await page.getByLabel('Até a página').fill('151');
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Informe uma página deste livro.')).toBeVisible();
  await page.getByLabel('Até a página').fill('1');
  await expect(page.getByText('Não pode ser antes da página inicial.')).toBeVisible();
  await semProblemas(page);
  await page.getByLabel('Até a página').fill(String(feitas + 6));
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Aula dada', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Até a página')).toHaveValue(String(feitas + 6));
  await page.goto('/frequencia/1');
  await expect(page.getByText(`Páginas ${feitas + 1}–${feitas + 6}`)).toBeVisible();

  await page.goto('/turmas/1');
  await expect(andamento.getByText(`${feitas + 6} de 150 páginas`)).toBeVisible();
  await expect(andamento.getByText('Previsão de término')).toBeVisible();
  await page.getByLabel('Meta de páginas por aula').fill('0');
  await page.getByRole('button', { name: 'Salvar meta' }).click();
  await expect(page.getByText(/De 1 a 100 páginas/)).toBeVisible();
  await page.getByLabel('Meta de páginas por aula').fill('20');
  await page.getByRole('button', { name: 'Salvar meta' }).click();
  await expect(page.getByText('Meta salva.')).toBeVisible();
  await expect(andamento.getByText('Abaixo da meta')).toBeVisible();
  await expect(page.getByText('Meta alterada: 20 páginas por aula')).toBeVisible();
  await andamento.getByText('Páginas em cada aula').click();
  await expect(andamento.getByRole('link', { name: '10/03/2027' })).toBeVisible();
  await semProblemas(page);
});

test('aula sem uso do livro é salva sem páginas', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto(`/frequencia/1/${HOJE}`);
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Aula dada', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Da página')).toHaveValue('');
});

test('dashboard mostra cada turma e leva até ela; falta de total é resolvida no livro', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  const lista = cartao(page, 'Andamento das turmas no livro');
  await expect(lista.getByRole('listitem')).toHaveCount(4);
  await lista.getByRole('button', { name: 'Ver mais (2)' }).click();
  await expect(lista.getByRole('listitem')).toHaveCount(6);
  await expect(lista.getByText(/de 150 páginas/).first()).toBeVisible();
  await semProblemas(page);
  await lista.getByRole('link', { name: /Peru/ }).click();
  const andamento = cartao(page, 'Andamento no livro');
  await expect(andamento.getByText('Falta cadastrar o total de páginas')).toBeVisible();
  await andamento.getByRole('link', { name: 'Cadastrar total de páginas' }).click();
  await page.getByLabel('Total de páginas').fill('120');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText(/salv/i).first()).toBeVisible();
  await page.goto('/turmas/5');
  await expect(andamento.getByText(/de 120 páginas/)).toBeVisible();
});

test('no dashboard, filtra por livro e professor e ordena pelas páginas feitas', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  const lista = cartao(page, 'Andamento das turmas no livro');
  const itens = lista.getByRole('listitem');
  await lista.getByRole('button', { name: 'Ver mais (2)' }).click();
  await expect(itens).toHaveCount(6);
  const escolher = async (campo: string, opcao: string | RegExp) => {
    await lista.getByRole('combobox', { name: campo }).click();
    await page.getByRole('option', { name: opcao }).first().click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
  };
  const paginas = async () =>
    (await itens.allInnerTexts()).map((t) =>
      Number(/(\d+) de \d+ páginas/.exec(t)?.[1] ?? /Páginas feitas: (\d+)/.exec(t)![1]),
    );

  await escolher('Ordenar por', 'Mais páginas feitas');
  const mais = await paginas();
  expect(mais).toEqual([...mais].sort((a, b) => b - a));
  expect(new Set(mais).size).toBeGreaterThan(2);
  await escolher('Ordenar por', 'Menos páginas feitas');
  expect(await paginas()).toEqual([...mais].reverse());

  await escolher('Professor', 'Daniel Nunes');
  const dele = await itens.count();
  expect(dele).toBeGreaterThan(0);
  expect(dele).toBeLessThan(6);
  await expect(itens.filter({ hasText: 'Daniel Nunes' })).toHaveCount(dele);
  await escolher('Livro', 'Interchange Intro');
  for (const texto of await itens.allInnerTexts()) expect(texto).toContain('Interchange Intro');
  await semProblemas(page);
  // Com um filtro, a ordem deixa de ser "Todos"; tocar em "Todos" desfaz tudo.
  await escolher('Ordenar por', 'Todos');
  await expect(itens).toHaveCount(6);
  await expect(lista.getByRole('combobox', { name: 'Livro' })).toHaveText('Todos');
  await expect(lista.getByRole('combobox', { name: 'Professor' })).toHaveText('Todos');
  const nomes = () => itens.locator('strong:first-child').first().innerText();
  await escolher('Ordenar por', 'Ordem alfabética (Z a A)');
  await expect.poll(nomes).toBe('Peru');
  await escolher('Ordenar por', 'Ordem alfabética (A a Z)');
  await expect.poll(nomes).toBe('Argentina');
});

test('secretaria acompanha, sem mudar a meta', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas/1');
  await expect(cartao(page, 'Andamento no livro').getByText(/de 150 páginas/)).toBeVisible();
  await expect(page.getByLabel('Meta de páginas por aula')).toHaveCount(0);
});
