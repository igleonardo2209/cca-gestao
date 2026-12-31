import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';
import { pdfFicticio } from './pdf-ficticio';

async function enviar(page: Page, botao: string, nome: string, paginas: number) {
  const escolha = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: botao }).click();
  await (
    await escolha
  ).setFiles({ name: nome, mimeType: 'application/pdf', buffer: pdfFicticio(paginas) });
}
async function trocarPara(page: Page, cargo: Parameters<typeof entrarComo>[1]) {
  await page.locator('header button.usuario').click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await entrarComo(page, cargo);
}
async function verNaTela(page: Page, paginas: number) {
  const janela = page.getByRole('dialog');
  await expect(janela.getByRole('heading', { name: /^Gabarito · / })).toBeVisible();
  await expect(janela.getByRole('img')).toHaveCount(paginas);
  await expect(janela.locator('img').first()).toBeVisible();
  return janela;
}

test('o gabarito fica ao lado da prova, no livro e no gerador', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/1');
  const cartao = page.locator('cca-provas-do-livro');
  await enviar(page, 'Enviar PDF: Gabarito, Unidades 3-4', 'respostas-3-4.pdf', 2);
  await expect(cartao.getByText('respostas-3-4.pdf')).toBeVisible();
  // O lugar da prova continua vazio.
  await expect(page.getByRole('button', { name: 'Enviar PDF: Unidades 3-4' })).toBeVisible();
  await semProblemas(page);

  await cartao.getByRole('button', { name: 'Ver gabarito: Unidades 3-4' }).click();
  const janela = await verNaTela(page, 2);
  const antes = (await janela.getByRole('img').first().boundingBox())!.width;
  await janela.getByRole('button', { name: 'Aumentar' }).click();
  await expect(janela.getByText('150%')).toBeVisible();
  expect((await janela.getByRole('img').first().boundingBox())!.width).toBeGreaterThan(antes);
  await semProblemas(page);
  await janela.getByRole('link', { name: 'Imprimir' }).click();

  await expect(page).toHaveURL(/\/gerador\?livro=1&prova=3-4&parte=gabaritos$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Gabarito PDF enviado' })).toBeChecked();
  await expect(page.getByText('Páginas marcadas: 2')).toBeVisible();
  await semProblemas(page);
  const aba = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Imprimir páginas marcadas' }).click();
  await aba;
  await expect(page.getByRole('link', { name: 'Baixar o PDF das páginas' })).toHaveAttribute(
    'download',
    'Interchange Intro - 3-4 - Gabarito.pdf',
  );

  // A prova da mesma unidade ainda não existe; o gabarito de outra entra por aqui.
  await page.locator('.parte', { hasText: 'Prova' }).click();
  await expect(page.getByText('A prova das unidades 3-4 de Interchange Intro ainda')).toBeVisible();
  await page.locator('.prova', { hasText: '1-2' }).first().click();
  await page.locator('.parte', { hasText: 'Gabarito' }).click();
  await expect(page.getByText('O gabarito das unidades 1-2 de Interchange')).toBeVisible();
  await enviar(page, 'Enviar PDF', 'respostas-1-2.pdf', 1);
  await expect(page.getByText('Páginas marcadas: 1')).toBeVisible();
  // Remover pede confirmação; cancelar mantém o arquivo.
  await page.getByRole('button', { name: 'Remover PDF' }).click();
  const pergunta = page.getByRole('alertdialog');
  await expect(pergunta.getByText('Remover o gabarito 1-2?')).toBeVisible();
  await pergunta.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('respostas-1-2.pdf')).toBeVisible();
  await page.getByRole('button', { name: 'Remover PDF' }).click();
  await pergunta.getByRole('button', { name: 'Remover PDF' }).click();
  await expect(page.getByText('O gabarito das unidades 1-2 de Interchange')).toBeVisible();
  await enviar(page, 'Enviar PDF', 'respostas-1-2.pdf', 1);
  await expect(page.getByText('Páginas marcadas: 1')).toBeVisible();
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Ver todos os livros' });
  await expect(page.getByText('2 de 8 gabaritos')).toBeVisible();
  await semProblemas(page);

  await page.goto('/materiais/1');
  await page.getByRole('button', { name: 'Remover PDF: Gabarito, Unidades 1-2' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remover PDF' }).click();
  await expect(cartao.getByText('respostas-1-2.pdf')).toHaveCount(0);
  await expect(cartao.getByText('respostas-3-4.pdf')).toBeVisible();
});

test('o professor abre o gabarito na tela das notas, sem perder o que digitou', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/avaliacoes');
  await page.locator('main').getByRole('link', { name: 'Colômbia', exact: true }).click();
  await page.getByRole('link', { name: 'Unidades 1-2' }).click();
  await expect(page.getByText('O gabarito desta prova ainda não foi enviado.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Ver gabarito/ })).toHaveCount(0);

  const notas = page.url();
  await expect(page.getByText('Colômbia · Interchange Intro')).toBeVisible();

  await trocarPara(page, 'Secretaria');
  await page.goto('/materiais/1');
  await enviar(page, 'Enviar PDF: Gabarito, Unidades 1-2', 'respostas.pdf', 1);
  await expect(page.getByText('respostas.pdf')).toBeVisible();

  await trocarPara(page, 'Professor');
  await page.goto(notas);
  const campo = page.locator('input[inputmode=decimal]').first();
  await campo.fill('7,5');
  await page.getByRole('button', { name: /Ver gabarito/ }).click();
  const janela = await verNaTela(page, 1);
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(campo).toHaveValue('7,5');
  await semProblemas(page);
});

test('só a secretaria e a direção enviam e removem PDFs', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/materiais/1');
  await expect(page.locator('cca-pdf-do-livro')).toBeVisible();
  await enviar(page, 'Enviar PDF: Unidades 1-2', 'prova.pdf', 1);
  await expect(page.getByText('prova.pdf')).toBeVisible();
  for (const cargo of ['Coordenação', 'Professor'] as const) {
    await trocarPara(page, cargo);
    await page.goto('/materiais/1');
    await expect(page.getByText('prova.pdf')).toBeVisible();
    await expect(page.locator('cca-pdf-do-livro')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /(Enviar|Trocar|Remover) PDF/ })).toHaveCount(0);
    await page.goto('/gerador?livro=1&prova=1-2');
    await expect(page.getByText('Páginas marcadas: 1')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remover PDF' })).toHaveCount(0);
  }
});
