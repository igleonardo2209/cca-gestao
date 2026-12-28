import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const criterio = (page: Page, n: number) =>
  page.getByRole('group', { name: `Critério ${n}`, exact: true });
const colunas = (page: Page) =>
  page.getByRole('region', { name: 'Como fica no boletim' }).getByRole('columnheader');

test('cadastra um livro novo, com unidades, provas e critérios próprios', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/materiais');
  await page.getByRole('link', { name: 'Novo livro' }).click();
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('Informe a coleção.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Livro' })).toBeFocused();

  await page.getByRole('textbox', { name: 'Livro' }).fill('Espacio Joven B2');
  await page.getByLabel('Coleção').fill('Espacio Joven');
  await page.getByLabel('Idioma', { exact: true }).last().selectOption('Espanhol');
  await page.getByLabel('Nível CEFR').selectOption('B2');
  // O próximo livro só pode ser do mesmo idioma.
  await expect(page.getByLabel('Próximo livro').getByRole('option')).toHaveText([
    'Nenhum',
    ...['A1', 'A2.1', 'A2.2', 'B1.1', 'B1.2'].map((v) => `Espacio Joven ${v}`),
  ]);

  const ativar = page.getByRole('button', { name: 'Salvar e ativar avaliação' });
  await page.getByLabel('Quantidade de unidades').fill('10');
  await page.getByLabel('Unidades por prova').fill('11');
  await page.getByLabel('Unidades por prova').blur();
  await expect(page.getByText('Número inteiro, até o total de unidades.')).toBeVisible();
  await page.getByLabel('Unidades por prova').fill('4');
  await expect(page.getByText('1-4, 5-8, 9-10')).toBeVisible();
  await expect(page.getByText('a última prova cobre menos unidades')).toBeVisible();

  for (const [n, nome, pontos] of [
    [1, 'Prueba escrita', '60'],
    [2, 'Prueba oral', '40'],
  ] as const) {
    await expect(ativar).toBeDisabled();
    await page.getByRole('button', { name: 'Adicionar critério' }).click();
    await expect(criterio(page, n).getByRole('textbox')).toBeFocused();
    await criterio(page, n).getByRole('textbox').fill(nome);
    await criterio(page, n).getByLabel('Pontos').fill(pontos);
  }
  await criterio(page, 1).getByLabel('Mínimo').fill('36');
  await expect(page.getByText('tirar menos de 36 em Prueba escrita.')).toBeVisible();
  await expect(colunas(page)).toHaveText(['Critério', /1-4/, /5-8/, /9-10/]);
  await ativar.click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Salvar e ativar avaliação' })
    .click();
  await expect(page.getByText('Avaliação em uso, versão 1')).toBeVisible();
  await expect(page).toHaveURL(/materiais\/18$/);
  await semProblemas(page);
  await page.reload();
  await expect(page.getByLabel('Nível CEFR')).toHaveValue(/B2/);
  await expect(page.getByLabel('Quantidade de unidades')).toHaveValue('10');
});

test('boletim do Interchange tem 8 lacunas e o do Passages tem 12', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/1');
  await expect(colunas(page)).toHaveCount(9);
  await expect(colunas(page).last()).toContainText('15-16');
  await page.goto('/materiais/5');
  await expect(colunas(page)).toHaveCount(13);
});

test('copia a avaliação de outro livro para completar um infantil', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.getByRole('link', { name: 'Definir avaliação: Guess What I', exact: true }).click();
  await expect(page.getByText('Faltam 80')).toBeVisible();
  await page.getByLabel('Copiar avaliação de outro livro').selectOption('Passages 1');
  await expect(page.getByText('Total completo')).toBeVisible();
  await expect(colunas(page)).toHaveCount(13);
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('Livro salvo.')).toBeVisible();
  await expect(page.getByText('Avaliação em rascunho')).toBeVisible();
});

test('muda a sequência e impede que ela volte ao começo', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/6');
  await page.getByLabel('Próximo livro').selectOption('Interchange Intro');
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('faria a sequência de livros voltar')).toBeVisible();
  await page.getByLabel('Próximo livro').selectOption('Global Changer Starter');
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('Livro salvo.')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos livros' }).click();
  await expect(page.locator('ol').first().locator('li').last()).toHaveText('Global Changer II');
});

test('avisa antes de perder alterações e permite descartar o rascunho', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/materiais/1');
  await criterio(page, 1).getByLabel('Pontos').fill('30');
  await expect(page.getByText('Passou 5')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos livros' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page).toHaveURL(/materiais\/1$/);
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await page.getByRole('button', { name: 'Descartar rascunho' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar rascunho' }).click();
  await expect(page.getByText('Total completo')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos livros' }).click();
  await expect(page).toHaveURL(/materiais$/);
});

test('professor só consulta', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/materiais');
  await expect(page.getByText('Interchange Intro').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Novo livro' })).toHaveCount(0);
  await page.goto('/materiais/5');
  await expect(page.getByText('tirar menos de 20 em Prova escrita.')).toBeVisible();
  await expect(colunas(page)).toHaveCount(13);
  await expect(page.locator('main form')).toHaveCount(0);
  await semProblemas(page);
});
