import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';
import { pdfFicticio } from './pdf-ficticio';

const prova = (nome: string, paginas: number) => ({
  name: nome,
  mimeType: 'application/pdf',
  buffer: pdfFicticio(paginas),
});

test('o perfil do livro tem um lugar por prova do boletim, e a prova abre no gerador', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/1');
  const cartao = page.locator('cca-provas-do-livro');
  await expect(
    cartao.getByText('Uma prova e um gabarito para cada coluna do boletim: 8 no total.'),
  ).toBeVisible();
  await expect(cartao.getByRole('listitem')).toHaveCount(8);
  await expect(cartao.getByRole('heading', { name: 'Unidades 15-16' })).toBeVisible();

  const escolha = page.waitForEvent('filechooser');
  await cartao.getByRole('button', { name: 'Enviar PDF: Unidades 3-4' }).click();
  await (await escolha).setFiles(prova('prova-3-4.pdf', 2));
  await expect(cartao.getByText('prova-3-4.pdf')).toBeVisible();
  await expect(cartao.getByText('Sem PDF')).toHaveCount(15);
  await semProblemas(page);

  await cartao.getByRole('link', { name: 'Ver e imprimir: Unidades 3-4' }).click();
  await expect(page).toHaveURL(/\/gerador\?livro=1&prova=3-4$/);
  await expect(page.getByRole('radio', { name: '3-4 PDF enviado' })).toBeChecked();
  // A prova já vem com todas as páginas marcadas.
  await expect(page.getByText('Páginas marcadas: 2')).toBeVisible();
  const aba = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Imprimir páginas marcadas' }).click();
  await aba;
  await expect(page.getByRole('link', { name: 'Baixar o PDF das páginas' })).toHaveAttribute(
    'download',
    'Interchange Intro - 3-4.pdf',
  );

  // Outra unidade, ainda sem prova: envia ali mesmo.
  await page.locator('.prova', { hasText: '1-2' }).first().click();
  await expect(page.getByText('A prova das unidades 1-2 de Interchange Intro ainda')).toBeVisible();
  const outra = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Enviar PDF' }).click();
  await (await outra).setFiles(prova('prova-1-2.pdf', 3));
  await expect(page.getByText('Páginas marcadas: 3')).toBeVisible();
  await semProblemas(page);

  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Ver todos os livros' });
  const estante = page.locator('cca-estante');
  await expect(estante.getByText('2 de 8 provas')).toBeVisible();
  await expect(estante.getByText('0 de 12 provas')).toHaveCount(2);
  await expect(estante.getByText('Livro sem prova')).toHaveCount(3);
  await semProblemas(page);
});

test('trocar e remover uma prova não mexe nas outras nem no livro', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/materiais/1');
  const cartao = page.locator('cca-provas-do-livro');
  for (const [n, nome] of [
    ['1-2', 'a.pdf'],
    ['5-6', 'b.pdf'],
  ]) {
    const escolha = page.waitForEvent('filechooser');
    await cartao.getByRole('button', { name: `Enviar PDF: Unidades ${n}` }).click();
    await (await escolha).setFiles(prova(nome, 1));
    await expect(cartao.getByText(nome)).toBeVisible();
  }
  await cartao.getByRole('button', { name: 'Remover PDF: Unidades 1-2' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remover PDF' }).click();
  await expect(cartao.getByText('a.pdf')).toHaveCount(0);
  await page.reload();
  await expect(cartao.getByText('b.pdf')).toBeVisible();
  await expect(cartao.getByText('Sem PDF')).toHaveCount(15);
});

test('professor vê e imprime as provas, sem enviar nem remover', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/materiais/1');
  const cartao = page.locator('cca-provas-do-livro');
  await expect(cartao.getByRole('listitem')).toHaveCount(8);
  await expect(cartao.getByRole('button', { name: /PDF/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Imprimir provas' }).click();
  await expect(page.getByText('Escolha de quais unidades é a prova.')).toBeVisible();
  await page.locator('.prova', { hasText: '7-8' }).click();
  await expect(page.getByText('A prova das unidades 7-8')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar PDF' })).toHaveCount(0);
});

test('remover o PDF do livro confirma e limpa o cartão', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/1');
  const cartao = page.locator('cca-pdf-do-livro');
  const escolha = page.waitForEvent('filechooser');
  await cartao.getByRole('button', { name: 'Enviar PDF' }).click();
  await (await escolha).setFiles(prova('livro.pdf', 2));
  await cartao.getByRole('button', { name: 'Remover PDF' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remover PDF' }).click();
  await expect(page.getByText('PDF removido')).toBeVisible();
  await expect(cartao.getByText('Nenhum PDF enviado.')).toBeVisible();
});
