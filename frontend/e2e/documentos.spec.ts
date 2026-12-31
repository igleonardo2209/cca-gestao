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

test('certificado em uma página; histórico com os boletins, uma página por ano letivo', async ({
  page,
}, info) => {
  await entrarComo(page, 'Direção');
  await page.goto('/alunos/2');
  await page.getByRole('link', { name: 'Emitir documento' }).click();
  await page.getByRole('radio', { name: /Certificado/ }).check();
  await expect(folha(page).getByText(/has successfully completed the/)).toBeVisible();
  // Preenchido sozinho: nível do CEFR, horas do contrato, livro e data.
  await expect(folha(page).getByText('Beginner Level', { exact: true })).toBeVisible();
  await expect(folha(page).getByText('A1 (Interchange Intro)')).toBeVisible();
  await expect(folha(page).getByText('Beginner Level - A1 English Course')).toBeVisible();
  await expect(folha(page).locator('.logo')).toHaveAttribute('src', 'marca/logo-papel.webp');
  await expect(folha(page).locator('.horas')).toHaveText('100');
  await expect(folha(page).getByText('10/12/2026')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Emitir e numerar' }).click();
  // O número só existe depois de emitir; o resto do texto já está na prévia.
  await expect(folha(page).getByText('No. 0001/2027')).toBeVisible();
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
  // A folha do histórico e uma folha por ano letivo, tudo em pé, em português mesmo com a tela em inglês.
  const boletins = page.locator('cca-folha-boletim');
  await expect(boletins).toHaveCount(2);
  await expect(boletins.nth(0)).toContainText('Interchange Intro');
  await expect(boletins.nth(1)).toContainText('Interchange 1');
  await expect(boletins.getByRole('heading', { name: 'Boletim escolar' })).toHaveCount(2);
  await expect(boletins.nth(0)).toContainText('Emitido em: ');
  // No histórico só a coordenação assina.
  await expect(boletins.getByText('Assinatura da coordenação')).toHaveCount(2);
  await expect(boletins.getByText('Assinatura dos pais ou responsáveis')).toHaveCount(0);
  await semProblemas(page);
  if (info.project.name === 'computador') {
    expect(await paginas()).toEqual({ n: 3, deitada: false });
    // Livros do mesmo ano dividem a página, mesmo com muitas observações.
    for (const [livros, observacoes] of [
      [2, 1],
      [3, 2],
      [4, 3],
      [1, 8],
    ]) {
      await page.evaluate(
        ([n, obs]) => {
          const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
          const c = b.documentos.find(
            (d: { conteudo: { tipo: string } }) => d.conteudo.tipo === 'HISTORICO',
          ).conteudo;
          const texto = 'Participa bem das aulas e melhorou muito na conversação. '.repeat(4);
          c.boletins = Array.from({ length: n }, (_, i) => ({
            ...c.boletins[0],
            turmaId: `9${i}`,
            observacoes: Array.from({ length: obs }, (_, id) => ({
              id,
              texto,
              por: 'Daniel Nunes',
              em: '2027-03-01T12:00:00.000Z',
              podeRemover: false,
            })),
          }));
          localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
        },
        [livros, observacoes],
      );
      await page.reload();
      await expect(boletins).toHaveCount(1);
      await expect(boletins.getByRole('table')).toHaveCount(livros);
      expect(await paginas()).toEqual({ n: 2, deitada: false });
    }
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

test('a direção corrige o certificado antes de emitir', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/documentos/novo?aluno=2');
  await page.getByRole('radio', { name: /Certificado/ }).check();
  await page.getByLabel('Nome do aluno no certificado').fill('Maria das Dores Exemplo de Souza');
  await page.getByLabel('Nome do livro', { exact: true }).fill('Passages 1A');
  // O nome do nível acompanha o nível.
  await page.getByLabel('Nível (CEFR)').fill('B2.1');
  await expect(page.getByLabel('Nome do nível no certificado')).toHaveValue('Upper Intermediate');
  await page.getByLabel('Horas do curso').fill('');
  const emitir = page.getByRole('button', { name: 'Emitir e numerar' });
  await expect(emitir).toBeDisabled();
  await page.getByLabel('Horas do curso').fill('60');
  await page.getByLabel('Data', { exact: true }).fill('2027-03-11');
  await expect(emitir).toBeDisabled();
  await page.getByLabel('Data', { exact: true }).fill('2027-02-01');
  await expect(folha(page).getByText('B2.1 (Passages 1A)')).toBeVisible();
  await semProblemas(page);
  await emitir.click();
  await expect(folha(page).getByText('No. 0001/2027')).toBeVisible();
  for (const x of ['Maria das Dores Exemplo de Souza', 'B2.1 (Passages 1A)', '60', '01/02/2027'])
    await expect(folha(page).getByText(x, { exact: true })).toBeVisible();

  // Voltar ao automático desfaz tudo de uma vez.
  await page.goto('/documentos/novo?aluno=2');
  await page.getByRole('radio', { name: /Certificado/ }).check();
  await page.getByLabel('Horas do curso').fill('60');
  await expect(folha(page).locator('.horas')).toHaveText('60');
  await page.getByRole('button', { name: 'Voltar ao preenchimento automático' }).click();
  await expect(folha(page).locator('.horas')).toHaveText('100');
});

test('a secretaria emite o certificado como o sistema preencheu', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/documentos/novo?aluno=2');
  await page.getByRole('radio', { name: /Certificado/ }).check();
  await expect(folha(page).getByText('A1 (Interchange Intro)')).toBeVisible();
  await expect(page.getByLabel('Horas do curso')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Emitir e numerar' })).toBeEnabled();
});

test('o certificado de espanhol sai todo em espanhol', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    const r = b.resultados.find((x: { alunoId: number }) => x.alunoId === 2);
    Object.assign(r, { idioma: 'Espanhol', livro: 'Espacio Joven A2.1', nivel: 'A2' });
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/documentos/novo?aluno=2');
  await page.getByRole('radio', { name: /Certificado/ }).check();
  const f = folha(page);
  await expect(f.getByRole('heading', { name: 'Certificado de aprovechamiento' })).toBeVisible();
  const logo = f.getByRole('img', { name: 'CCA Language School' });
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(f.getByText('Nivel Elemental', { exact: true })).toBeVisible();
  await expect(f.getByText('Curso de Español, Nivel Elemental - A2')).toBeVisible();
  await expect(f.getByText(/con un total de 100 horas lectivas/)).toBeVisible();
  await expect(f.getByText('Dirección de la escuela')).toBeVisible();
  expect(await f.innerText()).not.toMatch(/course|level|certify|hours|date\b/i);
  await page.getByLabel('Nível (CEFR)').fill('B1.1');
  await expect(page.getByLabel('Nome do nível no certificado')).toHaveValue('Intermedio');
  await semProblemas(page);
});
