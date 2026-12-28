import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2027-03-10T14:10:00')));

const escolher = (page: Page) =>
  page.locator('main input[type=file]').setInputFiles('public/favicon.png');

test('foto do aluno: escolher, enquadrar, ver no mural e remover', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos/1');
  await page.locator('main input[type=file]').setInputFiles({
    name: 'texto.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('não é foto'),
  });
  await expect(page.getByText('Use uma foto JPG, PNG ou WebP.')).toBeVisible();

  await escolher(page);
  const janela = page.getByRole('dialog', { name: 'Ajustar a foto' });
  await expect(janela.getByLabel('Aproximar')).toBeVisible();
  await semProblemas(page);
  await janela.getByLabel('Aproximar').press('End');
  const horizontal = janela.getByLabel('Mover para os lados');
  await expect(horizontal).toHaveValue('50');
  const quadro = (await janela.locator('canvas').boundingBox())!;
  await page.mouse.move(quadro.x + 100, quadro.y + 100);
  await page.mouse.down();
  await page.mouse.move(quadro.x + 160, quadro.y + 100, { steps: 4 });
  await page.mouse.up();
  expect(Number(await horizontal.inputValue())).toBeLessThan(50);
  await janela.getByRole('button', { name: 'Usar esta foto' }).click();
  await expect(page.getByText('Foto salva.')).toBeVisible();
  await expect(page.locator('cca-foto-perfil img')).toBeVisible();
  await expect(page.getByText('Foto atualizada')).toBeVisible();

  await page.goto('/mural');
  await expect(page.locator('main cca-avatar img')).not.toHaveCount(0);
  await page.goto('/alunos/1');
  await page.getByRole('button', { name: 'Remover foto' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remover foto' }).click();
  await expect(page.locator('cca-foto-perfil img')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Adicionar foto' })).toBeVisible();
});

test('mural: filtros por grupo, turma, nome e quem está sem foto', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/mural');
  const titulos = page.locator('main section h2');
  await expect(titulos.filter({ hasText: 'Direção' })).toBeVisible();
  await expect(titulos.filter({ hasText: 'Intro Tarde' })).toBeVisible();
  await semProblemas(page);

  await page.getByLabel('Mostrar').selectOption({ label: 'Professores' });
  await expect(titulos).toHaveCount(1);
  await expect(titulos).toContainText('Professores');
  // A turma escolhida junta professor e alunos.
  await page.getByLabel('Mostrar').selectOption({ label: 'Todos' });
  await page.getByLabel('Turma', { exact: true }).selectOption('1');
  await expect(titulos).toHaveCount(1);
  await expect(titulos).toContainText('Intro Tarde');
  await expect(page.locator('main section li small')).toHaveText(['Professor']);
  await page.getByLabel('Mostrar').selectOption({ label: 'Alunos' });
  await expect(page.locator('main section li small')).toHaveCount(0);
  // Direção não é de uma turma: o filtro de turma sai.
  await page.getByLabel('Mostrar').selectOption({ label: 'Direção' });
  await expect(page.getByLabel('Turma', { exact: true })).toHaveValue('0');
  await expect(titulos).toContainText('Direção');
  await page.getByLabel('Mostrar').selectOption({ label: 'Todos' });
  await page.getByLabel('Buscar por nome').fill('ninguém com este nome');
  await expect(page.getByText('Ninguém com estes filtros.')).toBeVisible();
  await page.getByLabel('Buscar por nome').fill('helena');
  await page.getByRole('link', { name: /Helena Prado/ }).click();
  await expect(page).toHaveURL(/funcionarios\/4$/);

  await page.goto('/turmas/1');
  await page.getByRole('link', { name: 'Ver mural' }).click();
  await expect(titulos).toHaveCount(1);
  await expect(titulos).toContainText('Intro Tarde');
});

test('professor troca a própria foto e vê só os alunos dele', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/conta');
  await escolher(page);
  await page.getByRole('button', { name: 'Usar esta foto' }).click();
  await expect(page.locator('header cca-avatar img')).toBeVisible();
  await page.goto('/mural');
  await page.getByLabel('Mostrar').selectOption({ label: 'Professores' });
  await page.getByLabel('Só quem está sem foto').check();
  await expect(page.locator('main section li').first()).toBeVisible();
  await expect(page.locator('main section li', { hasText: 'Daniel Nunes' })).toHaveCount(0);
  await page.goto('/alunos');
  const nome = await page.locator('cca-cartao-aluno .titulo a').first().textContent();
  await page.goto('/mural');
  await expect(page.getByRole('link', { name: nome! })).toBeVisible();
  await page.getByRole('link', { name: nome! }).click();
  await expect(page.getByRole('heading', { name: nome! })).toBeVisible();
  await expect(page.getByRole('button', { name: /foto/ })).toHaveCount(0);
});
