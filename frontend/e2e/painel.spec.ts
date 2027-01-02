import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});

test('números e gráficos levam aos registros', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.getByRole('link', { name: /^Alunos inativos 1/ }).click();
  await expect(page.getByLabel('Situação')).toHaveValue('INATIVO');
  await expect(page.locator('main').getByText('Heitor Campos')).toBeVisible();
  await expect(page.locator('main').getByText('Ana Clara Moura')).toHaveCount(0);
  await page.goBack();

  const idiomas = page.locator('cca-cartao-grafico', { hasText: 'Matrículas por idioma' });
  await expect(idiomas.locator('li').first()).toHaveText(/Inglês\s*18 alunos\s*72%/);
  await idiomas.getByRole('link', { name: 'Espanhol' }).click();
  await expect(page).toHaveURL(/\/alunos\?situacao=ATIVO&idioma=Espanhol$/);
  await expect(page.getByLabel('Idioma estudado')).toHaveValue('Espanhol');
  await page.goBack();

  // Toque na primeira barra do gráfico de turmas.
  const barras = page.locator('cca-cartao-grafico', { hasText: 'Alunos por turma' });
  await expect(barras.locator('svg path[fill]').filter({ visible: true }).first()).toBeVisible();
  const caixa = (await barras.locator('.tela').boundingBox())!;
  await barras.locator('.tela').click({ position: { x: caixa.width * 0.5, y: 18 } });
  await expect(page).toHaveURL(/\/turmas\/\d+$/);
  await page.goBack();

  // Pelo teclado, a tabela tem os mesmos links.
  const turmas = page.locator('cca-cartao-grafico', { hasText: 'Alunos por turma' });
  await turmas.getByText('Ver em tabela').click();
  await semProblemas(page);
  await turmas.getByRole('link', { name: 'Itália' }).click();
  await expect(page.getByRole('heading', { name: /Itália/ })).toBeVisible();
});

test('filtros dos gráficos ficam no endereço', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  const turmas = page.locator('cca-cartao-grafico', { hasText: 'Alunos por turma' });
  await turmas.getByText('Ver em tabela').click();
  const linhas = turmas.locator('tbody tr');
  await expect(linhas).toHaveCount(6);
  await page.getByRole('button', { name: 'Filtrar gráficos' }).click();
  await page.locator('main').getByLabel('Idioma', { exact: true }).selectOption('Espanhol');
  await expect(linhas).toHaveCount(1);
  await page.getByLabel('Período', { exact: true }).selectOption('Este ano');
  await expect(page).toHaveURL(/periodo=ano/);
  await page.reload();
  await expect(page.getByLabel('Período', { exact: true })).toHaveValue('ano');
  await turmas.getByText('Ver em tabela').click();
  await expect(linhas).toHaveCount(1);
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(linhas).toHaveCount(6);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('cada pessoa monta o seu dashboard', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.getByRole('button', { name: 'Personalizar' }).click();
  const pecas = page.locator('.peca');
  const nomes = () => pecas.locator('strong').allTextContents();
  await expect(pecas.first()).toContainText('Solicitações');
  await semProblemas(page);

  // Arrasta o primeiro para o lugar do segundo.
  const de = (await pecas.nth(0).locator('.alca').boundingBox())!;
  const para = (await pecas.nth(1).boundingBox())!;
  await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
  await page.mouse.down();
  await page.mouse.move(de.x + 30, de.y + 30, { steps: 4 });
  await page.mouse.move(para.x + para.width / 2, para.y + para.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(async () => (await nomes()).slice(0, 2))
    .toEqual(['Solicitação de Livro', 'Solicitações']);

  await page.getByRole('button', { name: 'Mover para antes: Turmas ativas' }).click();
  await page.getByRole('button', { name: /Pequeno.*: Alunos em risco/ }).click();
  await page.getByRole('button', { name: 'Remover: Atividades recentes' }).click();
  await page.getByLabel('Horários').uncheck();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Dashboard salvo.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Atalhos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Atividades recentes' })).toHaveCount(0);
  await expect(page.locator('.atalhos').getByRole('link', { name: 'Horários' })).toHaveCount(0);
  await expect(page.locator('cca-numero').first()).toContainText('Turmas ativas');
  await expect(page.locator('.painel-grade > .M cca-numero')).toContainText('Alunos em risco');

  // Sair no meio da edição pede confirmação.
  await page.getByRole('button', { name: 'Personalizar' }).click();
  await page.getByRole('button', { name: 'Adicionar: Atividades recentes' }).click();
  await page.goBack();
  const aviso = page.getByRole('alertdialog');
  await aviso.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  await aviso.getByRole('button', { name: 'Restaurar padrão' }).click();
  await expect(page.getByText('Dashboard padrão restaurado.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Atividades recentes' })).toBeVisible();
});

test('aluno em risco aparece no dashboard, na lista, na turma e na ficha', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.getByRole('link', { name: /Ver todos.*Alertas de frequência/ }).click();
  await expect(page.getByLabel('Motivo')).toHaveValue('FREQUENCIA');
  await semProblemas(page);
  await page.getByLabel('Motivo').selectOption('Avaliação pendente');
  await expect(page.locator('main').getByText('Gabriela Souto')).toHaveCount(0);
  await page.getByLabel('Motivo').selectOption('');
  await page.getByRole('link', { name: 'Abrir ficha: Gabriela Souto' }).click();
  await expect(page.getByRole('heading', { name: 'Pontos de atenção' })).toBeVisible();
  await semProblemas(page);
  await page.goto('/turmas/1');
  const atencao = page.locator('cca-lista-risco');
  await expect(atencao.getByText('Risco de reprovação')).toBeVisible();
  await expect(atencao.getByText(/Frequência baixa/)).toBeVisible();
  // Turma sem alerta não mostra a seção.
  await page.goto('/turmas/2');
  await expect(page.getByRole('heading', { name: /^Alunos/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pontos de atenção' })).toHaveCount(0);
});

test('aniversariantes: mês, filtros e lista para imprimir', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.getByRole('link', { name: /^Ver o mês/ }).click();
  await expect(page.getByRole('heading', { name: 'Aniversariantes de março' })).toBeVisible();
  await page.getByLabel('Mês').selectOption('janeiro');
  await expect(page.getByRole('heading', { name: 'Aniversariantes de janeiro' })).toBeVisible();
  await page.getByLabel('Quem').selectOption('Professores');
  await expect(page.locator('cca-lista-aniversariantes li')).toHaveCount(1);
  await expect(page.locator('main').getByText('Daniel Nunes')).toBeVisible();
  await semProblemas(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByLabel('Mês')).toBeHidden();
  await expect(page.locator('main').getByText('Daniel Nunes')).toBeVisible();
});

test('evolução: o período muda no próprio cartão', async ({ page }) => {
  await entrarComo(page, 'Direção');
  const evolucao = page.locator('cca-cartao-grafico', { hasText: 'Evolução de matrículas' });
  await expect(evolucao.getByRole('combobox')).toHaveValue('180');
  await evolucao.getByText('Ver em tabela').click();
  await expect(evolucao.locator('tbody tr')).toHaveCount(6);
  await expect(evolucao.locator('tbody tr').last()).toHaveText(/Mar\s*22 alunos/);
  await evolucao.getByRole('combobox').selectOption('Últimos 12 meses');
  await expect(page).toHaveURL(/periodo=365/);
  await expect(evolucao.locator('tbody tr')).toHaveCount(13);
});

for (const [hora, antes, depois] of [
  ['11:58:30', 'Bom dia', 'Boa tarde'],
  ['17:58:30', 'Boa tarde', 'Boa noite'],
  ['04:58:30', 'Boa noite', 'Bom dia'],
])
  test(`a saudação passa de ${antes} para ${depois} com a página aberta`, async ({ page }) => {
    await page.clock.install({ time: new Date(`2027-03-10T${hora}`) });
    await entrarComo(page, 'Direção');
    await expect(page.getByRole('heading', { name: `${antes}, Helena!` })).toBeVisible();
    await page.clock.runFor('03:00');
    await expect(page.getByRole('heading', { name: `${depois}, Helena!` })).toBeVisible();
  });
