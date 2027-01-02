import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const ANO = new Date().getFullYear() + 1;

test('secretaria renova, imprime, registra a assinatura com a cópia e cancela', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/matriculas');
  await expect(page.getByRole('heading', { name: `Rematrícula ${ANO}` })).toBeVisible();
  // Só a direção mexe no período.
  await expect(page.getByRole('button', { name: 'Mudar período' })).toHaveCount(0);
  await semProblemas(page);
  await page.getByRole('link', { name: 'Renovar: Camila Teixeira, Inglês' }).click();

  await expect(page.getByLabel('Tipo')).toHaveValue('REMATRICULA');
  // Só o idioma e o livro, sem a turma.
  await expect(page.getByLabel('Curso', { exact: false }).first().locator('option')).toHaveText([
    'Inglês: Interchange 2',
  ]);
  await expect(page.getByLabel('Campanha')).toHaveValue(`CAMPANHA DE MATRÍCULAS ${ANO}`);
  await semProblemas(page);
  // Sem o CPF de quem assina, não passa.
  await page.getByRole('button', { name: 'Conferir contrato' }).click();
  const cpf = page.getByLabel('CPF do responsável');
  await expect(cpf).toBeFocused();
  await cpf.fill('111.444.777-35');
  // A mensalidade é fixa, e o desconto é obrigatório: quem não dá desconto digita 0.
  await expect(page.getByText('Mensalidade sem desconto: R$ 199,90 (valor fixo)')).toBeVisible();
  await expect(page.getByLabel('Mensalidade (R$)')).toHaveCount(0);
  await page.getByRole('button', { name: 'Conferir contrato' }).click();
  await expect(page.getByLabel('Desconto (R$)')).toBeFocused();
  await page.getByLabel('Desconto (R$)').fill('50');
  // O valor do livro também é digitado em cada contrato.
  await page.getByRole('button', { name: 'Conferir contrato' }).click();
  await expect(page.getByLabel('Valor do livro (R$)')).toBeFocused();
  await page.getByLabel('Valor do livro (R$)').fill('250,50');
  await expect(page.getByText('Mensalidade com desconto: R$ 149,90')).toBeVisible();
  await page.getByRole('button', { name: 'Conferir contrato' }).click();

  const folha = page.locator('cca-folha-contrato');
  await expect(folha).toContainText('Camila Teixeira');
  await expect(folha).toContainText('111.444.777-35');
  await expect(folha).toContainText('R$ 149,90');
  await expect(folha).toContainText('R$ 250,50');
  await expect(folha).toContainText('Prévia, sem número');
  // Mexeu em um campo: precisa conferir de novo.
  await page.getByLabel('RG do responsável').fill('1234567');
  await expect(folha).toHaveCount(0);
  await page.getByRole('button', { name: 'Conferir contrato' }).click();
  await expect(folha).toContainText('1234567');
  await page.getByRole('button', { name: 'Emitir e numerar' }).click();

  await expect(page).toHaveURL(/\/matriculas\/\d+$/);
  await expect(folha).toContainText(/Nº 0003\//);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Registrar assinatura' }).click();
  const janela = page.getByRole('dialog');
  await janela.locator('input[type=file]').setInputFiles('public/favicon.png');
  await expect(janela.getByText('favicon.png').first()).toBeVisible();
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar assinatura' }).click();
  await expect(page.getByText('Assinatura registrada.')).toBeVisible();
  await expect(page.getByText('favicon.png').first()).toBeVisible();

  await page.getByRole('button', { name: 'Cancelar contrato' }).click();
  await janela.getByLabel('Motivo').fill('Mudou de cidade');
  await janela.getByRole('button', { name: 'Cancelar contrato' }).click();
  await expect(folha).toContainText('CONTRATO CANCELADO');
  await expect(page.getByRole('button', { name: 'Registrar assinatura' })).toHaveCount(0);
});

test('o contrato cabe em duas folhas A4 em pé e em tela de 320 px', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/matriculas/1');
  await expect(page.locator('cca-folha-contrato')).toBeVisible();
  // O logo aparece no alto e no fim.
  await expect(page.locator('cca-folha-contrato img')).toHaveCount(2);
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  expect(pdf).toMatch(/\/MediaBox\s*\[0 0 59[45][.\d]* 84[12][.\d]*\]/);
  // Com nomes e endereço longos e em cima do limite, ainda são duas folhas.
  await page.evaluate(() => {
    for (const e of document.querySelectorAll('cca-folha-contrato .pessoa dd'))
      if (/[a-z]{3}/i.test(e.textContent!)) e.textContent = 'Nome Comprido da Silva '.repeat(4);
  });
  const cheio = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(cheio.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const url of ['/matriculas', '/matriculas/1', '/matriculas/novo?aluno=1']) {
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('cca-estado')).toHaveCount(0);
    await semProblemas(page);
  }
});

test('direção muda o período e os valores que já vêm preenchidos', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/matriculas');
  await page.getByRole('button', { name: 'Mudar período' }).click();
  await page.getByLabel('Fim').fill(`${ANO - 1}-01-02`);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar período' }).click();
  await expect(page.getByText('Período salvo.')).toBeVisible();

  await page.goto('/configuracoes/contrato');
  const modelo1 = page.getByRole('region', { name: 'Modelo 1' });
  await expect(modelo1.getByLabel('Mensalidade (R$)')).toHaveValue('199,90');
  await expect(
    page.getByRole('region', { name: 'Modelo 2' }).getByLabel('Mensalidade (R$)'),
  ).toHaveValue('179,90');
  await expect(page.getByLabel('Guess What').locator('option:checked')).toHaveText(/^Contrato 2/);
  await expect(page.getByLabel('Espacio Joven').locator('option:checked')).toHaveText(
    /^Contrato 1/,
  );
  await expect(modelo1.getByLabel('Valor do livro (R$)')).toHaveCount(0);
  await modelo1.getByLabel('Mensalidade (R$)').fill('300,00');
  const texto = page.getByLabel('Cláusulas');
  const antes = await texto.inputValue();
  await texto.fill(`${antes}\n[Alunno]`);
  await expect(page.getByRole('alert')).toContainText('Alunno');
  await texto.fill(`${antes}\nCláusula nova para [Aluno].`);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar', exact: false }).first().click();
  await expect(page.getByText('de R$ 199,90 para R$ 300,00')).toBeVisible();
  // Limite de desconto: vazio é sem limite, e valor torto não passa.
  const limite = page.getByLabel('Maior desconto por mês (R$)');
  await expect(limite).toHaveValue('');
  await limite.fill('abc');
  await page.getByRole('button', { name: 'Salvar', exact: false }).first().click();
  await expect(limite).toHaveAttribute('aria-invalid', 'true');
  await limite.fill('30');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar', exact: false }).first().click();
  await expect(page.getByText('de vazio para R$ 30,00')).toBeVisible();
  await page.goto('/matriculas/novo?aluno=2');
  await expect(page.getByText('Mensalidade sem desconto: R$ 300,00')).toBeVisible();
});

test('professor não vê contratos', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await expect(page.getByRole('link', { name: 'Matrículas' })).toHaveCount(0);
  await page.goto('/alunos/1');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Matrículas e contratos')).toHaveCount(0);
});
