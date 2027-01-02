import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});

/** Encurta o livro da turma 1 para uma prova só, que os dados de exemplo já trazem completa. */
const encurtarLivro = (page: Page) =>
  page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    b.turmas[0].avaliacao.unidades = 2;
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
  });
const trocarPara = async (page: Page, cargo: string) => {
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    b.sessao = null;
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
  });
  await entrarComo(page, cargo);
};
const fechamento = (page: Page) => page.getByRole('region', { name: 'Fechamento do livro' });
const etapa = async (page: Page, acao: string) => {
  await fechamento(page).getByRole('button', { name: acao }).click();
  await semProblemas(page);
  await page.getByRole('alertdialog').getByRole('button', { name: acao }).click();
};

test('professor finaliza, coordenação revisa, direção confirma e o aluno avança', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/avaliacoes/1');
  await expect(fechamento(page)).toContainText('Faltam notas nas unidades: 3-4');
  await expect(fechamento(page).getByRole('button')).toHaveCount(0);
  await encurtarLivro(page);
  await page.reload();
  await expect(fechamento(page)).toContainText('avança para Interchange 1');
  await etapa(page, 'Finalizar notas');
  await expect(fechamento(page)).toContainText('Aguardando revisão');
  await expect(page.getByRole('heading', { name: 'Ver notas' })).toBeVisible();

  await trocarPara(page, 'Coordenação');
  await page.goto('/avaliacoes/ano-letivo');
  await expect(page.getByText('Aguardando revisão')).toBeVisible();
  await page.getByRole('link', { name: 'Colômbia' }).click();
  await etapa(page, 'Concluir revisão');
  await expect(fechamento(page)).toContainText('Aguardando confirmação');

  await trocarPara(page, 'Direção');
  await page.goto('/avaliacoes/1');
  await fechamento(page).getByRole('button', { name: 'Confirmar resultado' }).click();
  await expect(page.getByRole('alertdialog')).toContainText(
    'A turma continua a mesma e passa para Interchange 1.',
  );
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirmar resultado' }).click();
  // Mesma turma, livro novo e ainda sem notas.
  await expect(page.getByRole('heading', { name: 'Notas de Colômbia' })).toBeVisible();
  await expect(page.locator('cca-cabecalho-pagina')).toContainText('Interchange 1');
  await expect(fechamento(page)).toContainText('Notas em aberto');
  await semProblemas(page);
  await page.getByRole('link', { name: 'Interchange Intro (anterior)' }).click();
  await expect(fechamento(page)).toContainText('Resultado final');
  await expect(fechamento(page)).toContainText('Livro fechado');
  await semProblemas(page);
  await page.goto('/avaliacoes/1-1/boletim/7');
  await expect(page.locator('.folha')).toContainText('Reprovado');

  await page.goto('/turmas/1');
  await expect(page.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Alunos (3)' })).toBeVisible();
  await expect(page.getByText('Livro atual')).toBeVisible();
  await expect(page.getByText('Reprovado, a turma mudou de livro')).toBeVisible();
  await expect(
    page.getByText('Mudou de livro: de Interchange Intro para Interchange 1'),
  ).toBeVisible();
  await semProblemas(page);

  await page.goto('/alunos/1');
  await expect(page.getByText('Aprovado em Interchange Intro (2027)')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Livros anteriores' })).toBeVisible();
  await expect(page.locator('main').getByRole('link', { name: 'Colômbia' })).toBeVisible();
  await semProblemas(page);
});

test('do Guess What III, a direção leva a turma para o Interchange', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await encurtarLivro(page);
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    b.turmas[0].livroId = 11;
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
  });
  await page.goto('/avaliacoes/1');
  await etapa(page, 'Finalizar notas');
  await etapa(page, 'Concluir revisão');
  await fechamento(page).getByRole('button', { name: 'Confirmar resultado' }).click();
  const janela = page.getByRole('dialog');
  const confirmar = janela.getByRole('button', { name: 'Confirmar resultado' });
  await confirmar.click();
  await expect(janela.getByText('Escolha o que acontece com a turma.')).toBeVisible();
  await janela.getByLabel('Continuar em outro livro').check();
  await confirmar.click();
  await expect(janela.getByText('Preencha este campo.')).toBeVisible();
  await janela.getByLabel('Próximo livro').selectOption('Interchange Intro');
  await semProblemas(page);
  await confirmar.click();
  await expect(page.locator('cca-cabecalho-pagina')).toContainText('Interchange Intro');
  await page.goto('/turmas/1');
  await expect(page.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Mudou de livro: de Guess What III para Interchange Intro'),
  ).toBeVisible();
});

test('reabrir exige motivo e volta ao começo', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await encurtarLivro(page);
  await page.goto('/avaliacoes/1');
  await etapa(page, 'Finalizar notas');
  await fechamento(page).getByRole('button', { name: 'Reabrir notas' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByRole('button', { name: 'Reabrir notas' }).click();
  await expect(janela.getByText('Preencha este campo.')).toBeVisible();
  await janela.getByLabel('Motivo').fill('Nota trocada');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Reabrir notas' }).click();
  await expect(janela).toHaveCount(0);
  await expect(fechamento(page)).toContainText('Notas em aberto');
  await page.goto('/turmas/1');
  await expect(page.getByText('Notas de Interchange Intro reabertas: Nota trocada')).toBeVisible();
});

test('quem entra depois tem as unidades anteriores opcionais, e a secretaria pode mudar', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  // Transferência leva a unidade inicial; aqui ela é mudada à mão.
  await page.goto('/turmas/6');
  const incluir = page.getByLabel('Aluno para incluir');
  await incluir.selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Incluir na turma' }).click();
  await page.getByRole('button', { name: /^Unidade inicial: / }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Notas obrigatórias a partir das unidades').selectOption('9-10');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar unidade' }).click();
  await expect(page.getByText('Notas a partir das unidades 9-10', { exact: true })).toBeVisible();
  await page.goto('/avaliacoes/6');
  await expect(page.getByRole('row').nth(1).getByText('op', { exact: true })).toHaveCount(4);
  await page.getByRole('row').nth(1).getByRole('link').click();
  await expect(page.locator('.folha')).toContainText('op: unidades de antes de o aluno entrar');
  await semProblemas(page);
});

test('direção cadastra um ano letivo e ele aparece ao criar turma', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/avaliacoes');
  await page.getByRole('link', { name: 'Ano letivo' }).click();
  await page.getByRole('button', { name: 'Novo ano letivo' }).click();
  const janela = page.getByRole('dialog');
  await expect(janela.getByLabel('Ano letivo')).toHaveValue('2029');
  await janela.getByLabel('Início das aulas').fill('2028-02-01');
  await janela.getByLabel('Fim das aulas').fill('2029-12-10');
  await janela.getByRole('button', { name: 'Salvar ano letivo' }).click();
  await expect(janela.getByText('A data precisa ser do ano letivo.')).toBeVisible();
  await semProblemas(page);
  await janela.getByLabel('Início das aulas').fill('2029-02-01');
  await janela.getByRole('button', { name: 'Salvar ano letivo' }).click();
  await expect(janela).toHaveCount(0);
  await page.getByLabel('Ano letivo').selectOption('2029');
  await expect(page.getByText('Nenhum livro fechado neste ano.')).toBeVisible();
  await expect(page.getByText('De 01/02/2029 a 10/12/2029')).toBeVisible();
  await page.goto('/turmas/nova');
  await expect(page.getByLabel('Ano de início').getByRole('option', { name: '2029' })).toHaveCount(
    1,
  );
});
