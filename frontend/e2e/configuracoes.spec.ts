import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
  await entrarComo(page, 'Direção');
});
test('dados da escola e documentos aparecem no boletim', async ({ page }) => {
  await page.goto('/configuracoes');
  await page.getByRole('link', { name: /Dados da escola/ }).click();
  await page.getByLabel('CNPJ').fill('11222333000182');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('CNPJ inválido. Confira os 14 caracteres.')).toBeVisible();
  await page.getByLabel('CNPJ').fill('11222333000181');
  await expect(page.getByLabel('CNPJ')).toHaveValue('11.222.333/0001-81');
  await page.getByLabel('Razão social').fill('Escola Exemplo Ltda.');
  const arquivo = page.locator('input[type=file]');
  await arquivo.setInputFiles({
    name: 'x.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg/>'),
  });
  await expect(page.getByText(/Use uma imagem PNG, JPG ou WebP/)).toBeVisible();
  await arquivo.setInputFiles('public/favicon.png');
  await expect(page.getByRole('button', { name: 'Usar a logo do sistema' })).toBeVisible();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Configurações salvas.')).toBeVisible();
  await expect(page.getByText('de CCA IDIOMAS EIRELI para Escola Exemplo Ltda.')).toBeVisible();
  await semProblemas(page);

  await page.goto('/configuracoes/documentos');
  const boletins = page.locator('section', {
    has: page.getByRole('heading', { name: 'Boletins' }),
  });
  await boletins.getByRole('checkbox', { name: 'CNPJ' }).check();
  await expect(boletins.getByText('11.222.333/0001-81')).toBeVisible();
  await page.getByLabel('Rodapé').fill('Documento interno');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Configurações salvas.')).toBeVisible();
  await semProblemas(page);

  await page.goto('/avaliacoes/1/boletim/1');
  await expect(page.getByText('11.222.333/0001-81')).toBeVisible();
  await expect(page.getByText('Documento interno')).toBeVisible();
  await expect(page.locator('cca-folha-boletim .logo')).toHaveAttribute('src', /^data:image\/png/);
  await semProblemas(page);
});

test('regras valem para turma e livro novos', async ({ page }) => {
  await page.goto('/configuracoes/regras');
  const vagas = page.getByLabel('Vagas sugeridas por turma');
  await vagas.fill('101');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Número inteiro fora do limite.')).toBeVisible();
  await semProblemas(page);
  await vagas.fill('12');
  await page.getByLabel('Média mínima sugerida').fill('65');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('de 0 para 12')).toBeVisible();
  await page.goto('/turmas/nova');
  await expect(page.getByLabel('Limite de alunos')).toHaveValue('12');
  await page.goto('/materiais/novo');
  await expect(page.getByLabel(/Média mínima/).first()).toHaveValue('65');
});

test('idiomas: adicionar, proteger o que está em uso', async ({ page }) => {
  await page.goto('/configuracoes/idiomas');
  await page.getByRole('button', { name: 'Adicionar idioma' }).click();
  await page.getByRole('textbox', { name: 'Idioma' }).fill('inglês');
  await page.getByLabel('Níveis').last().fill('A1, A1');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Este nome já existe.')).toBeVisible();
  await expect(page.getByText('Até 20 níveis, sem repetir.')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('textbox', { name: 'Idioma' }).fill('Francês');
  await page.getByLabel('Níveis').last().fill('A1, A2');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Francês' })).toBeVisible();
  await page.getByRole('checkbox').first().uncheck();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText(/Inglês tem livro ou turma em uso/)).toBeVisible();
});
