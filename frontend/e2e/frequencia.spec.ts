import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const HOJE = '2027-03-10';
const grupo = (page: Page, nome: string) => page.getByRole('group', { name: nome });
const trocar = async (page: Page, cargo: Parameters<typeof entrarComo>[1]) => {
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify({ ...b, sessao: null }));
  });
  await entrarComo(page, cargo);
};
async function registrar(page: Page) {
  await page.goto(`/frequencia/1/${HOJE}`);
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await grupo(page, 'Gabriela Souto').getByLabel('Ausente').check();
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Aula dada', { exact: true })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  // Quarta-feira, durante a aula da turma 1.
  await page.clock.setFixedTime(new Date(`${HOJE}T14:10:00`));
});

test('professor abre a próxima aula, faz a chamada e ela fica como dada', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await expect(page.getByRole('heading', { name: 'Sua próxima aula' })).toBeVisible();
  await expect(page.getByText('Acontecendo agora')).toBeVisible();
  await expect(page.getByText('Hoje, 14:00–15:30')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: 'Abrir aula' }).click();
  await expect(page.getByText('Ainda não registrada')).toBeVisible();

  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Marque a presença deste aluno.')).toHaveCount(4);
  await expect(grupo(page, 'Ana Clara Moura').getByRole('radio').first()).toBeFocused();
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await grupo(page, 'Marina Couto').getByLabel('Justificado').check();
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Preencha este campo.')).toBeVisible();
  await grupo(page, 'Marina Couto').getByLabel('Justificativa').fill('Consulta');
  await grupo(page, 'Gabriela Souto').getByLabel('Ausente').check();
  await page.getByLabel('Conteúdo da aula').fill('Unidade 3: rotina diária');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar aula' }).click();

  await expect(page.getByText('Aula dada', { exact: true })).toBeVisible();
  await expect(page.getByText('Registrada por Daniel Nunes')).toBeVisible();
  await expect(page.getByLabel('Conteúdo da aula')).toHaveValue('Unidade 3: rotina diária');
  await semProblemas(page);
  await page.goto('/dashboard');
  // A próxima passa a ser a das 16h.
  await expect(page.getByText('Hoje, 16:00–17:30')).toBeVisible();
  await expect(page.getByText('Acontecendo agora')).toHaveCount(0);
});

test('aula esquecida aparece na página inicial e pode ser registrada', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await expect(page.getByText('Aulas sem registro')).toBeVisible();
  await page.getByRole('link', { name: 'Registrar aula: Colômbia' }).click();
  await expect(page).toHaveURL(/\/frequencia\/1\/2027-03-08$/);
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Aula dada', { exact: true })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByText('Hoje, 14:00–15:30')).toBeVisible();
  await expect(page.getByText('Aulas sem registro')).toHaveCount(0);
});

test('sair sem salvar avisa; aula futura não abre a chamada', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto(`/frequencia/1/${HOJE}`);
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await page.locator('main').getByRole('link', { name: 'Ver aulas' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(grupo(page, 'Ana Clara Moura').getByLabel('Presente')).toBeChecked();
  await page.goto('/frequencia/1/2027-03-15');
  await expect(page.getByText('A chamada abre no dia da aula.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar aula' })).toHaveCount(0);
});

test('correção do professor vai para a coordenação, que aprova', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await registrar(page);
  await page.getByRole('button', { name: 'Pedir correção' }).click();
  await grupo(page, 'Gabriela Souto').getByLabel('Presente').check();
  await page.getByLabel('Motivo da correção').fill('Chegou atrasada');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Enviar para a coordenação' }).click();
  await expect(page.getByText('Aguardando a coordenação')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pedir correção' })).toHaveCount(0);

  await trocar(page, 'Coordenação');
  await page.goto('/frequencia');
  const pedido = page.locator('cca-lista-correcoes li', { hasText: 'Gabriela Souto' });
  await expect(pedido).toContainText('de Ausente para Presente');
  await expect(pedido).toContainText('Chegou atrasada');
  await pedido.getByRole('button', { name: 'Aprovar' }).click();
  await expect(pedido).toHaveCount(0);
  await page.goto(`/frequencia/1/${HOJE}`);
  await expect(page.getByText('Aprovada: Marcos Teles')).toBeVisible();
  await expect(page.locator('main').getByText('Ausente', { exact: true })).toHaveCount(0);
});

test('justificar não apaga o conteúdo que está sendo digitado', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await registrar(page);
  await page.getByLabel('Conteúdo da aula').fill('Rascunho');
  await page.getByRole('button', { name: 'Justificar falta: Gabriela Souto' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByRole('button', { name: 'Justificar falta' }).click();
  await expect(janela.getByText('Preencha este campo.')).toBeVisible();
  await janela.getByLabel('Justificativa').fill('Atestado');
  await janela.getByRole('button', { name: 'Justificar falta' }).click();
  await expect(page.getByText('Justificado', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Conteúdo da aula')).toHaveValue('Rascunho');
  await page.getByRole('button', { name: 'Salvar conteúdo' }).click();
  await expect(page.getByText('Conteúdo salvo.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Conteúdo da aula')).toHaveValue('Rascunho');
});

test('painel filtra alunos em alerta, turma e período', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/frequencia');
  const alunos = page.getByRole('table', { name: 'Alunos' }).locator('tbody tr');
  await expect(alunos).toHaveCount(16);
  await semProblemas(page);
  await page.getByLabel('Só alunos em alerta').check();
  await expect(alunos).toHaveCount(1);
  await expect(alunos).toContainText('Gabriela Souto');
  await page.getByLabel('De', { exact: true }).fill('2027-03-10');
  await page.getByLabel('Até', { exact: true }).fill('2027-03-01');
  await page.getByLabel('Até', { exact: true }).blur();
  await expect(page.getByText('A data final precisa ser depois da inicial.')).toBeVisible();
});

test('secretaria justifica, sem fazer chamada; ficha mostra a frequência', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/frequencia');
  await expect(page.getByText('Correções para aprovar')).toHaveCount(0);
  await page.goto(`/frequencia/1/${HOJE}`);
  await expect(page.getByText('ainda não foi registrada pelo professor')).toBeVisible();
  await page.goto('/alunos/7');
  await expect(page.getByText(/^Frequência no ano\s*\d/)).toBeVisible();
  await expect(page.getByText('Frequência baixa', { exact: true })).toBeVisible();
});

test('coordenação exclui registro lançado no dia errado', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/frequencia/2');
  await page.locator('main .linhas a').first().click();
  await page.getByRole('button', { name: 'Excluir registro da aula' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Excluir registro da aula' })
    .click();
  await expect(page.getByText('Ainda não registrada')).toBeVisible();
  await page.goto('/turmas/2');
  await expect(page.getByText(/Registro da aula de .* excluído/)).toBeVisible();
});

test('professor escolhe a data e abre a aula pela lista da turma', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/frequencia/1');
  await page.getByLabel('Data da aula').fill('2027-03-08');
  await page.getByRole('button', { name: 'Abrir aula' }).click();
  await expect(page).toHaveURL(/\/frequencia\/1\/2027-03-08$/);
  await expect(page.getByRole('button', { name: 'Salvar aula' })).toBeVisible();
});

test('frequência em cartões: percentual do período, alerta e a lista de antes', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  await page.goto('/frequencia');
  const cartoes = page.locator('cca-cartao-turma');
  await expect(cartoes).toHaveCount(6);
  const primeiro = cartoes.filter({ hasText: 'Colômbia' });
  await expect(primeiro).toContainText(/Frequência\s*\d+/);
  await expect(primeiro).toContainText(/Aulas dadas: [1-9]/);
  await expect(primeiro).toContainText('Alunos em alerta: 1');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Lista' }).click();
  await expect(page.getByRole('link', { name: 'Ver aulas: Colômbia' })).toBeVisible();
  await page.getByRole('button', { name: 'Cartões' }).click();
  await primeiro.getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Aulas de Colômbia' })).toBeVisible();
});

test('tarefa de casa: confere a da aula anterior sem perder a chamada e deixa a próxima', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto(`/frequencia/1/${HOJE}`);
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await page.getByRole('button', { name: 'Conferir tarefa de casa' }).click();
  const tarefa = page.getByRole('region', { name: 'Conferir tarefa de casa' });
  await expect(tarefa).toBeFocused();
  await expect(tarefa.getByText(/Unidade 4\s+·\s+páginas \d+–\d+/)).toBeVisible();
  await tarefa.getByRole('button', { name: 'Marcar que todos fizeram' }).click();
  const ana = tarefa.getByRole('group', { name: 'Ana Clara Moura' });
  await ana.getByRole('button', { name: 'Em parte' }).click();
  await expect(ana.getByRole('button', { name: 'Em parte' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(ana.getByRole('button', { name: 'Fez', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  const marina = tarefa.getByRole('group', { name: 'Marina Couto' });
  await marina.getByRole('button', { name: 'Fez', exact: true }).click();
  await semProblemas(page);

  // Salvar a chamada não apaga a conferência em andamento.
  const proxima = page.getByRole('group', { name: 'Tarefa de casa para a próxima aula' });
  await expect(proxima.getByLabel('Unidade')).toHaveValue(/4$/);
  await proxima.getByLabel('Unidade').selectOption('');
  await proxima.getByLabel('Página inicial').fill('42');
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(proxima.getByText('Escolha a unidade da tarefa.')).toBeVisible();
  await proxima.getByLabel('Unidade').selectOption({ label: '5' });
  await proxima.getByLabel('Página final').fill('41');
  await expect(page.getByText('Aula dada', { exact: true })).toHaveCount(0);
  await proxima.getByLabel('Página final').fill('44');
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Aula dada', { exact: true })).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Em parte' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.locator('main').getByRole('link', { name: 'Ver aulas' }).click();
  const aviso = page.getByRole('alertdialog');
  await aviso.getByRole('button', { name: 'Cancelar' }).click();
  await tarefa.getByRole('button', { name: 'Salvar conferência' }).click();
  await expect(page.getByText('Tarefa conferida.')).toBeVisible();

  await page.reload();
  await expect(ana.getByRole('button', { name: 'Em parte' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(marina.locator('[aria-pressed=true]')).toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'Ver aulas' }).click();
  await expect(page.getByText('Tarefa de casa: páginas 42–44')).toBeVisible();

  // A conta aparece ao lançar notas e o total do livro, na ficha.
  await page.goto('/avaliacoes/1/2');
  await expect(
    page.getByText(/^Tarefas de casa desta prova: fez: \d+, em parte: \d+/).first(),
  ).toBeVisible();
  await page.goto('/alunos/1');
  await expect(page.getByText('Tarefa de casa no livro').first()).toBeVisible();
  await semProblemas(page);
});

test('ficha da turma mostra as tarefas de casa: totais, quem fez e o que falta conferir', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/turmas/1');
  const secao = page.getByRole('region', { name: 'Tarefas de casa' });
  await expect(secao.getByText('Ana Clara Moura').first()).toBeVisible();
  await expect(secao.getByText('Aguardando a próxima aula')).toHaveCount(1);
  await expect(secao.locator('.tarefas > li')).toHaveCount(5);
  await secao.getByRole('button', { name: 'Ver todas as 7 tarefas' }).click();
  await expect(secao.locator('.tarefas > li')).toHaveCount(7);
  const conferida = secao.locator('details').first();
  await conferida.locator('summary').click();
  await expect(conferida.getByText('Ana Clara Moura')).toBeVisible();
  await semProblemas(page);

  // Dada a aula seguinte, a tarefa passa a pedir conferência, com o caminho até ela.
  await registrar(page);
  await page.locator('main').getByRole('link', { name: 'Ver aulas' }).click();
  await page.locator('main').getByRole('link', { name: 'Ver turma' }).click();
  await secao.getByRole('link', { name: /^Conferir tarefa de casa/ }).click();
  await expect(page).toHaveURL(new RegExp(`/frequencia/1/${HOJE}$`));

  await trocar(page, 'Secretaria');
  await page.goto('/turmas/1');
  await expect(secao.getByText('Não conferida', { exact: true }).first()).toBeAttached();
  await expect(secao.getByRole('link', { name: /^Conferir/ })).toHaveCount(0);
});

test('reposição: marca, vê o conflito, confirma e a falta vira presença', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await registrar(page);
  // Só a falta justificada libera a reposição.
  const repor = page.getByRole('link', { name: 'Repor: Gabriela Souto' });
  const justificar = page.getByRole('button', { name: 'Justificar falta: Gabriela Souto' });
  await expect(justificar).toBeVisible();
  await expect(repor).toHaveCount(0);
  await justificar.click();
  await page.getByRole('dialog').getByLabel('Justificativa').fill('Atestado');
  await page.getByRole('dialog').getByRole('button', { name: 'Justificar falta' }).click();
  await repor.click();
  await expect(page).toHaveURL(/reposicoes\?aluno=\d+/);
  const desta = /^Marcar reposição: Gabriela Souto, 10\/03\/2027/;
  await page.getByRole('button', { name: desta }).click();
  const janela = page.getByRole('dialog');
  // Só ele mesmo na lista, já escolhido.
  await expect(janela.getByLabel('Professor').locator('option:checked')).toHaveText('Daniel Nunes');
  await janela.getByRole('button', { name: 'Salvar reposição' }).click();
  await expect(janela.getByText('Preencha este campo.')).toHaveCount(3);
  await janela.getByLabel('Dia').fill('2027-03-09');
  await expect(janela.getByText('Não pode ser antes da falta.')).toBeVisible();
  await semProblemas(page);
  // A turma dele tem aula neste horário.
  await janela.getByLabel('Dia').fill(HOJE);
  await janela.getByLabel('Início').fill('15:00');
  await janela.getByLabel('Fim').fill('16:00');
  await janela.getByRole('button', { name: 'Salvar reposição' }).click();
  await expect(page.getByText('O professor já tem aula nesse horário.')).toBeVisible();
  await janela.getByLabel('Início').fill('12:00');
  await janela.getByLabel('Fim').fill('13:00');
  await janela.getByRole('button', { name: 'Salvar reposição' }).click();
  await expect(janela).toHaveCount(0);
  await expect(page.getByText('Hoje, 12:00–13:00, com Daniel Nunes')).toBeVisible();
  await semProblemas(page);

  await page.getByRole('button', { name: /^Confirmar: Gabriela Souto, 10/ }).click();
  await janela.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(janela.getByText('Escolha uma opção.')).toBeVisible();
  await janela.getByRole('radio', { name: /^Veio/ }).check();
  await janela.getByLabel('O que foi feito (opcional)').fill('Diálogos da unidade 3');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Feito: Diálogos da unidade 3')).toBeVisible();
  await expect(page.getByRole('button', { name: desta })).toHaveCount(0);
  await page.goto(`/frequencia/1/${HOJE}`);
  await expect(page.getByText('Reposta em 10/03/2027')).toBeVisible();
  await semProblemas(page);
});

test('reposições no perfil do aluno e na página inicial do professor', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await expect(page.getByRole('heading', { name: 'Reposições com você' })).toBeVisible();
  await semProblemas(page);
  await page
    .getByRole('link', { name: /^Abrir: / })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Reposições marcadas' })).toBeVisible();
  await page.getByRole('button', { name: /^Cancelar: / }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar reposição' }).click();
  await expect(page.getByText('Nenhuma reposição marcada.')).toBeVisible();
  await page.goto('/alunos/13');
  await expect(page.getByRole('heading', { name: 'Reposições' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Marcar reposição: / }).first()).toBeVisible();
  await semProblemas(page);
});
