import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});
const folha = (page: Page) => page.locator('cca-folha-documento');

test('declarações: escolher aluno, conferir a prévia e emitir', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/documentos');
  await expect(page.getByText('Nenhum documento emitido ainda.')).toBeVisible();
  await page.getByRole('link', { name: 'Emitir documento' }).click();
  await page.getByLabel('Buscar').fill('ana clara');
  await page.getByRole('link', { name: /Escolher: Ana Clara Moura/ }).click();
  await expect(folha(page).getByText('Prévia, sem número')).toBeVisible();
  await expect(folha(page).getByText(/tem matrícula ativa nesta escola/)).toBeVisible();
  await expect(page.getByRole('radio', { name: /Certificado/ })).toBeDisabled();
  await semProblemas(page);

  await page.getByRole('radio', { name: /frequência/ }).check();
  await expect(folha(page).getByText(/de 01\/01\/2027 a 10\/03\/2027/)).toBeVisible();
  await page.getByLabel('Até', { exact: true }).fill('2027-03-11');
  await expect(page.getByText(/Confira as datas/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Emitir e numerar' })).toBeDisabled();
  await page.getByLabel('De', { exact: true }).fill('2020-01-01');
  await page.getByLabel('Até', { exact: true }).fill('2020-02-01');
  await expect(page.getByText('Não há aulas registradas nesse período.')).toBeVisible();
  await page.getByLabel('Até', { exact: true }).fill('2027-03-10');
  await expect(folha(page).getByText(/de 01\/01\/2020 a 10\/03\/2027/)).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Emitir e numerar' }).click();

  await expect(folha(page).getByText('Nº 0001/2027')).toBeVisible();
  await expect(page).toHaveTitle(/Declaração de frequência – Ana Clara Moura/);
  await semProblemas(page);
  await page.getByRole('link', { name: 'Ver documentos' }).click();
  await page.getByRole('link', { name: 'Abrir: 0001/2027' }).click();
  await expect(folha(page).getByText('Nº 0001/2027')).toBeVisible();
});

test('certificado em uma página; histórico com todos os boletins, um por página', async ({
  page,
}, info) => {
  await entrarComo(page, 'Direção');
  await page.goto('/alunos/2');
  await page.getByRole('link', { name: 'Emitir documento' }).click();
  await page.getByRole('radio', { name: /Certificado/ }).check();
  await expect(folha(page).getByText(/has successfully completed the book/)).toBeVisible();
  await page.getByRole('button', { name: 'Emitir e numerar' }).click();
  // O número só existe depois de emitir; o resto do texto já está na prévia.
  await expect(folha(page).getByText('No. 0001/2027')).toBeVisible();
  await expect(folha(page).getByText(/on December 10, 2026/)).toBeVisible();
  await semProblemas(page);
  // O texto do documento continua em português com a tela em inglês.
  await page.getByRole('button', { name: 'Idioma', exact: true }).click();
  await page
    .getByRole('menuitem', { name: 'English' })
    .or(page.getByRole('menuitemradio', { name: 'English' }))
    .click();
  await expect(page.getByRole('button', { name: /Print/ })).toBeVisible();
  await expect(folha(page).getByRole('heading', { name: /certificate/i })).toBeVisible();

  const paginas = async () => {
    const pdf = await page.pdf({ preferCSSPageSize: true });
    const caixa = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf.toString('latin1'))!;
    return {
      n: pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g)!.length,
      deitada: Number(caixa[1]) > Number(caixa[2]),
    };
  };
  if (info.project.name === 'computador') expect(await paginas()).toEqual({ n: 1, deitada: true });

  await page.goto('/documentos/novo?aluno=2');
  await page.getByRole('radio', { name: /Transcript/ }).check();
  await expect(folha(page).getByRole('cell', { name: 'Aprovação' })).toBeVisible();
  await page.getByRole('button', { name: 'Issue and number' }).click();
  await expect(folha(page).getByText('Nº 0002/2027')).toBeVisible();
  // A folha do histórico e um boletim por livro, em português mesmo com a tela em inglês.
  const boletins = page.locator('cca-folha-boletim');
  await expect(boletins).toHaveCount(2);
  await expect(boletins.nth(0)).toContainText('Interchange Intro');
  await expect(boletins.nth(1)).toContainText('Interchange 1');
  await expect(boletins.getByRole('heading', { name: 'Boletim escolar' })).toHaveCount(2);
  await expect(boletins.nth(0)).toContainText('Emitido em: ');
  await semProblemas(page);
  if (info.project.name === 'computador') {
    expect(await paginas()).toEqual({ n: 3, deitada: false });
    // No papel, o boletim ocupa a A4 deitada inteira, e não a largura da primeira folha.
    await page.emulateMedia({ media: 'print' });
    const largura = await boletins.nth(0).evaluate((e) => e.getBoundingClientRect().width);
    expect(Math.round((largura * 25.4) / 96)).toBe(297);
  }
});

test('certificado de resultado que mudou não pode ser impresso', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/documentos/novo?aluno=2');
  await page.getByRole('radio', { name: /Certificado/ }).check();
  await page.getByRole('button', { name: 'Emitir e numerar' }).click();
  await expect(folha(page).getByText('No. 0001/2027')).toBeVisible();
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.resultados = [];
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.reload();
  await expect(page.getByText(/Este certificado não vale mais/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Imprimir/ })).toHaveCount(0);
  await page.goto('/documentos');
  await expect(page.getByText('Sem validade', { exact: true })).toBeVisible();
  await semProblemas(page);
});
