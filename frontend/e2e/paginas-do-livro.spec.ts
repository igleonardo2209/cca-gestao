import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';
import { pdfFicticio } from './pdf-ficticio';

test('o PDF do livro abre no gerador, e só as páginas marcadas são impressas', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/1');
  const campo = page.locator('cca-pdf-do-livro input[type=file]');
  await campo.setInputFiles({
    name: 'falso.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('não é um PDF'),
  });
  await expect(page.getByText('Este arquivo não é um PDF.')).toBeVisible();
  await campo.setInputFiles({
    name: 'livro-ficticio.pdf',
    mimeType: 'application/pdf',
    buffer: pdfFicticio(12),
  });
  await expect(page.getByText('livro-ficticio.pdf')).toBeVisible();
  // As duas primeiras folhas são capa: a página 1 é a terceira.
  await page.getByLabel('Folha do PDF com a página 1').fill('3');
  await page.getByLabel('Folha do PDF com a página 1').press('Tab');
  await expect(page.getByText('Numeração salva.')).toBeVisible();
  await semProblemas(page);

  await page.getByRole('link', { name: 'Imprimir páginas do livro' }).click();
  await expect(page).toHaveURL(/\/gerador\?livro=1$/);
  const pagina = (n: number) => page.getByRole('button', { name: `Página ${n}`, exact: true });
  // As páginas só são desenhadas quando chegam perto da tela.
  await pagina(1).scrollIntoViewIfNeeded();
  await expect(pagina(1).locator('img')).toBeVisible();
  await expect(pagina(10)).toBeVisible();
  await expect(pagina(11)).toHaveCount(0);

  const texto = page.getByLabel('Ou digite as páginas');
  await page.getByRole('button', { name: 'Só pares' }).click();
  await expect(texto).toHaveValue('2, 4, 6, 8, 10');
  await page.getByLabel('Da página').fill('3');
  await page.getByLabel('Até a página').fill('7');
  await page.getByRole('button', { name: 'Só ímpares' }).click();
  await expect(texto).toHaveValue('3, 5, 7');
  await page.getByRole('button', { name: 'Todas', exact: true }).click();
  await expect(texto).toHaveValue('3-7');
  await page.getByLabel('Até a página').fill('99');
  await expect(page.getByText('Use páginas de 1 a 10, da menor para a maior.')).toBeVisible();

  await texto.fill('1, 15');
  await expect(page.getByText('Use números de 1 a 10, como 1, 3, 5-8.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Imprimir páginas marcadas' })).toBeDisabled();
  await texto.fill('2, 5-6');
  await expect(pagina(5)).toHaveAttribute('aria-pressed', 'true');
  await pagina(6).click();
  await pagina(9).click();
  await expect(texto).toHaveValue('2, 5, 9');
  await page.getByRole('button', { name: 'Início, folha 1' }).click();
  await expect(page.getByText('Páginas marcadas: 4')).toBeVisible();
  await semProblemas(page);

  // O PDF abre em outra aba e também fica para baixar, com cada página inteira em uma folha A4.
  const aba = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Imprimir páginas marcadas' }).click();
  await aba;
  const baixar = page.getByRole('link', { name: 'Baixar o PDF das páginas' });
  await expect(baixar).toHaveAttribute('download', 'Interchange Intro.pdf');
  const pdf = await baixar.evaluate(async (a: HTMLAnchorElement) => (await fetch(a.href)).text());
  expect(pdf.startsWith('%PDF-')).toBe(true);
  expect(pdf.match(/\/MediaBox \[0 0 595\.28 841\.89\]/g)).toHaveLength(4);
  expect(pdf.match(/\/Filter \/DCTDecode/g)).toHaveLength(4);
  // Mudar a escolha tira o PDF antigo, para ninguém imprimir o errado.
  await pagina(9).click();
  await expect(baixar).toHaveCount(0);
  // Imprimir pelo menu do navegador não sai em branco: diz qual botão usar.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByText('Para imprimir as páginas do livro, marque')).toBeVisible();
});

test('cada livro cadastrado tem o seu lugar, com envio ali mesmo', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/gerador');
  await page.locator('.tipo', { hasText: 'Páginas do livro' }).click();
  const estante = page.locator('cca-estante');
  for (const livro of ['Interchange Intro', 'Passages 2', 'Guess What III', 'Espacio Joven A1'])
    await expect(estante.getByRole('heading', { name: livro, exact: true })).toBeVisible();
  await semProblemas(page);
  const escolha = page.waitForEvent('filechooser');
  await estante.getByRole('button', { name: 'Enviar PDF: Passages 2' }).click();
  await (
    await escolha
  ).setFiles({ name: 'p2.pdf', mimeType: 'application/pdf', buffer: pdfFicticio(3) });
  await estante.getByRole('button', { name: 'Ver páginas: Passages 2' }).click();
  await expect(page.getByRole('button', { name: 'Página 3', exact: true })).toBeVisible();
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Ver todos os livros' });
  await expect(estante.getByText('PDF enviado', { exact: true })).toHaveCount(1);
});

test('professor imprime, mas não envia nem troca o PDF', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/materiais/1');
  await expect(page.getByRole('link', { name: 'Imprimir páginas do livro' })).toBeVisible();
  await expect(page.locator('cca-pdf-do-livro')).toHaveCount(0);
  await page.getByRole('link', { name: 'Imprimir páginas do livro' }).click();
  await expect(page.getByText('ainda não tem PDF.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Enviar no perfil do livro' })).toHaveCount(0);
  await page.locator('.tipo', { hasText: 'Lista de presença' }).click();
  await expect(page.getByRole('region', { name: 'Prévia do documento' })).toBeVisible();
});
