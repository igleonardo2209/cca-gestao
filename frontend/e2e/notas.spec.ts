import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const aluno = (page: Page, nome: string) => page.getByRole('group', { name: nome });
const nota = (page: Page, nome: string, avaliacao: string) =>
  aluno(page, nome).getByRole('textbox', { name: avaliacao });
async function preencher(page: Page, nome: string, valores: string[]) {
  const campos = aluno(page, nome).getByRole('textbox');
  for (const [i, v] of valores.entries()) await campos.nth(i).fill(v);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});

test('professor lança as notas de uma prova e vê o total e a situação', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/avaliacoes');
  await page.locator('main').getByRole('link', { name: 'Intro Tarde', exact: true }).click();
  await page.getByRole('link', { name: 'Unidades 5-6' }).click();
  await expect(page.getByRole('heading', { name: 'Unidades 5-6' })).toBeVisible();

  await nota(page, 'Ana Clara Moura', 'Prova escrita').fill('25,5');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(page.getByText('De 0 a 25, até 2 casas.')).toBeVisible();
  await expect(nota(page, 'Ana Clara Moura', 'Prova escrita')).toBeFocused();
  await semProblemas(page);

  await preencher(page, 'Ana Clara Moura', ['22,5', '20', '18', '14', '15']);
  await preencher(page, 'Gabriela Souto', ['16', '10', '10', '10', '10']);
  await nota(page, 'Marina Couto', 'Prova escrita').fill('20');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(aluno(page, 'Ana Clara Moura')).toContainText('Total: 89,5');
  await expect(aluno(page, 'Ana Clara Moura')).toContainText('Atingiu a média');
  await expect(aluno(page, 'Gabriela Souto')).toContainText('Em recuperação');
  await expect(aluno(page, 'Marina Couto')).toContainText('Faltam notas');
  await semProblemas(page);
  await page.reload();
  await expect(nota(page, 'Ana Clara Moura', 'Prova escrita')).toHaveValue('22,5');
});

test('recuperação se repete até passar e vale a maior nota', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/avaliacoes/1/1');
  // Gabriela é a aluna 7 dos dados de exemplo: escrita abaixo de 16.
  const linha = aluno(page, 'Gabriela Souto');
  await expect(linha).toContainText('Abaixo do mínimo em: Prova escrita');
  const lancar = async (valor: string) => {
    await linha.getByRole('button', { name: /^Lançar recuperação/ }).click();
    const janela = page.getByRole('dialog');
    await expect(janela.getByLabel('Avaliação').getByRole('option')).toHaveCount(1);
    await janela.getByLabel('Nota da recuperação').fill(valor);
    await semProblemas(page);
    await janela.getByRole('button', { name: 'Salvar recuperação' }).click();
    await expect(janela).toHaveCount(0);
  };
  await lancar('10');
  await expect(linha).toContainText('Recuperação 1: 10');
  await expect(linha).toContainText('Em recuperação');
  await lancar('17,5');
  await expect(linha).toContainText('Recuperação 2: 17,5');
  await expect(linha).toContainText('Atingiu a média');
  await expect(linha.getByRole('button', { name: /^Lançar recuperação/ })).toHaveCount(0);

  await linha.getByRole('button', { name: /^Desfazer recuperação/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Desfazer recuperação' }).click();
  await expect(linha).toContainText('Em recuperação');
  await expect(linha).not.toContainText('Recuperação 2');
});

test('dividir um critério em duas avaliações, editar e excluir', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/avaliacoes/1/4');
  await page.getByRole('button', { name: 'Acrescentar avaliação' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByRole('button', { name: 'Salvar avaliação' }).click();
  await expect(janela.getByText('Preencha este campo.')).toHaveCount(3);
  await janela.getByLabel('Critério').selectOption('Workbook');
  await janela.getByLabel('Nome da avaliação').fill('Workbook, parte 2');
  await janela.getByLabel('Nota máxima').fill('10');
  await janela.getByLabel('Peso').fill('2');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar avaliação' }).click();
  await expect(aluno(page, 'Ana Clara Moura').getByRole('textbox')).toHaveCount(6);

  await page.getByRole('button', { name: 'Editar: Workbook, parte 2' }).click();
  await janela.getByLabel('Nome da avaliação').fill('Workbook final');
  await janela.getByRole('button', { name: 'Salvar avaliação' }).click();
  await page.getByRole('button', { name: 'Excluir avaliação: Workbook final' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir avaliação' }).click();
  await expect(aluno(page, 'Ana Clara Moura').getByRole('textbox')).toHaveCount(5);
});

test('notas digitadas não se perdem ao sair, trocar o idioma ou abrir outra ação', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/avaliacoes/1/5');
  const campo = page.getByRole('textbox').first();
  await campo.fill('21');
  await page.getByRole('button', { name: 'Acrescentar avaliação' }).click();
  await expect(page.getByText('Salve as notas digitadas antes de continuar.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Idioma', exact: true }).click();
  await page.getByRole('menuitem', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Save grades' })).toBeVisible();
  await expect(campo).toHaveValue('21');
  await page.getByRole('link', { name: 'Class grades' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
});

test('boletim: observação, alterações para a coordenação e impressão', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/avaliacoes/3/1');
  await page.getByRole('textbox').nth(1).fill('24');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(page.getByText('Notas salvas.')).toBeVisible();
  await page.goto('/alunos/3');
  await page.getByRole('link', { name: 'Boletim' }).click();
  await expect(page.getByRole('heading', { name: 'Boletim escolar', exact: true })).toBeVisible();
  await expect(page.getByText('Média parcial')).toBeVisible();
  await expect(page.getByRole('row', { name: /Prova escrita/ })).toContainText('19 R');
  await page.getByLabel('Observação', { exact: true }).fill('Boa evolução na escrita.');
  await page.getByRole('button', { name: 'Acrescentar observação' }).click();
  await expect(page.getByText('Preencha este campo.')).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: 'Boa evolução' })).toContainText(
    'Marcos Teles',
  );
  await semProblemas(page);

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: /Imprimir/ })).toBeHidden();
  await expect(page.getByLabel('Observação', { exact: true })).toBeHidden();
  await expect(page.getByRole('banner')).toBeHidden();
  await expect(page.getByText('Boa evolução na escrita.')).toBeVisible();
  await expect(page.getByText('Assinatura da coordenação')).toBeVisible();
  await expect(page.getByText('Assinatura dos pais ou responsáveis')).toBeVisible();
  // Só o Chromium gera PDF: a folha inteira cabe em uma página A4.
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  const cortado = await page.locator('main').evaluate((e) => getComputedStyle(e).overflow);
  expect(cortado).toBe('visible');
});

test('secretaria consulta sem lançar; painel leva a quem está em recuperação', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.evaluate(() => {
    for (const [chave, texto] of Object.entries(localStorage)) {
      if (!texto.includes('"turmas":[')) continue;
      const banco = JSON.parse(texto);
      banco.turmas.find((t: { id: number }) => t.id === 5).avaliacao = null;
      localStorage.setItem(chave, JSON.stringify(banco));
    }
  });
  await page.goto('/avaliacoes');
  await expect(page.getByText('Livro sem avaliação')).toBeVisible();
  await page.getByRole('link', { name: 'Abrir prova: Gabriela Souto, 1-2' }).click();
  await expect(aluno(page, 'Gabriela Souto')).toContainText('Em recuperação');
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Salvar notas' })).toHaveCount(0);
  await page.goto('/avaliacoes/1/boletim/7');
  await expect(page.getByRole('button', { name: /Imprimir/ })).toBeVisible();
  await expect(page.getByLabel('Observação', { exact: true })).toHaveCount(0);
});

test('Espacio Joven: pontos fixos por unidade, sem divisão a fazer', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/avaliacoes/5/5');
  await expect(page.getByRole('heading', { name: 'Unidade 5', exact: true })).toBeVisible();
  await expect(page.getByText(/Divida os outros/)).toHaveCount(0);
  const primeiro = page.locator('.aluno').first();
  for (const [nome, ate] of [
    ['Prova escrita', '54'],
    ['Thematic Class', '20'],
    ['Libro de ejercicios', '13'],
    ['Participação', '13'],
  ])
    await expect(primeiro.locator('label').filter({ hasText: nome })).toContainText(`até ${ate}`);
  await semProblemas(page);
});

test('critério que o professor divide: reparte os pontos antes de lançar as notas', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  // Nenhum livro vem mais assim: a turma volta à divisão pelo professor.
  await page.evaluate(() => {
    for (const [chave, texto] of Object.entries(localStorage)) {
      if (!texto.includes('"turmas":[')) continue;
      const banco = JSON.parse(texto);
      const turma = banco.turmas.find((t: { id: number }) => t.id === 5);
      turma.avaliacao.criterios.forEach((c: { livre: boolean }, i: number) => (c.livre = i > 0));
      for (const linha of turma.avaliacao.porProva)
        for (const valor of linha.slice(1)) valor.pontos = null;
      const dela = banco.avaliacoes
        .filter((a: { turmaId: number }) => a.turmaId === 5)
        .map((a: { id: number }) => a.id);
      banco.notas = banco.notas.filter(
        (n: { avaliacaoId: number }) => !dela.includes(n.avaliacaoId),
      );
      localStorage.setItem(chave, JSON.stringify(banco));
    }
  });
  await page.goto('/avaliacoes/5/1');
  await expect(page.getByRole('heading', { name: 'Unidade 1', exact: true })).toBeVisible();
  const campo = (nome: string) => page.getByRole('textbox', { name: nome, exact: true });
  const salvar = page.getByRole('button', { name: 'Salvar divisão' });
  await expect(page.getByText('vale 58. Divida os outros 42 pontos')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar notas' })).toHaveCount(0);
  await expect(campo('Prova oral')).toHaveCount(0);
  await campo('Thematic Class').fill('32,5');
  await expect(page.getByText('Faltam 9,5')).toBeVisible();
  await expect(salvar).toBeDisabled();
  await campo('Libro de ejercicios').fill('9,5');
  await expect(page.getByText('Total completo')).toBeVisible();
  await semProblemas(page);
  await salvar.click();
  await expect(page.getByText('Divisão salva.')).toBeVisible();
  await expect(page.getByText('Mínimo de 23,2 em Prova escrita.')).toBeVisible();
  // Participação ficou com zero: não aparece para lançar.
  await expect(page.getByRole('textbox', { name: 'Thematic Class' }).first()).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Participação' })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Thematic Class' }).first().fill('18');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(page.getByText('a divisão não muda mais')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mudar divisão' })).toHaveCount(0);
  await semProblemas(page);
});

test('notas em cartões: média, recuperação e a lista de antes', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/avaliacoes');
  const cartoes = page.locator('cca-cartao-turma');
  await expect(cartoes).toHaveCount(6);
  const primeiro = cartoes.filter({ hasText: 'Intro Tarde' });
  await expect(primeiro).toContainText('Seg e Qua, 14:00–15:30');
  await expect(primeiro).toContainText(/Média da turma\s*\d/);
  await expect(primeiro).toContainText('Em recuperação: 1');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Lista' }).click();
  await page.getByRole('link', { name: 'Abrir notas: Intro Tarde' }).click();
  await expect(page.getByRole('heading', { name: 'Notas de Intro Tarde' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Abrir notas: Intro Tarde' })).toBeVisible();
});

test('nota pelas tarefas de casa vai para o boletim, e a do professor vale mais', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/avaliacoes/1/2');
  const ana = aluno(page, 'Ana Clara Moura');
  const campo = ana.getByRole('textbox', { name: /^Workbook/ });
  await expect(campo).toHaveValue('');
  const conta = ana.getByText(/^Pelas tarefas de casa: /);
  const nota = (await conta.innerText()).split(': ')[1];
  const linha = page.getByRole('row', { name: /^Workbook/ });
  const noBoletim = async (valor: string) => {
    await page.goto('/avaliacoes/1/boletim/1');
    await expect(linha.getByRole('cell').nth(1)).toHaveText(valor);
    await page.goto('/avaliacoes/1/2');
  };
  await semProblemas(page);
  await noBoletim(nota);

  await campo.fill('14');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(
    ana.getByText(`Pelas tarefas de casa seria ${nota}.`, { exact: false }),
  ).toBeVisible();
  await noBoletim('14');
  await campo.fill('');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(conta).toBeVisible();
  await noBoletim(nota);
});

test('o critério das tarefas de casa é escolhido no cadastro do livro', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/3');
  const campo = page.getByLabel('Nota pelas tarefas de casa');
  await expect(campo.locator('option:checked')).toHaveText('Workbook');
  await campo.selectOption({ label: 'Participação' });
  await expect(page.getByText(/^Participação: a nota sai das tarefas de casa/)).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('Avaliação em rascunho')).toBeVisible();
  await page.reload();
  await expect(campo.locator('option:checked')).toHaveText('Participação');
});
