import { expect, Page, test } from '@playwright/test';
import { entrar, hoje, semRecusas } from './apoio';

const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira'];
const dia = [...DIAS, 'Sexta-feira', 'Sábado'][new Date(`${hoje()}T12:00:00`).getDay()];
const grupo = (page: Page, nome: string) => page.getByRole('group', { name: nome });

test.describe.configure({ mode: 'serial' });
test.afterEach(() => semRecusas());

test('sistema novo: sem ano letivo a turma não é criada, e a direção cadastra o ano', async ({
  browser,
}) => {
  const secretaria = await entrar(browser, 'secretaria');
  await secretaria.goto('/turmas/nova');
  await expect(secretaria.getByText('a direção precisa cadastrar o ano letivo')).toBeVisible();
  await expect(secretaria.getByRole('button', { name: 'Salvar turma' })).toBeDisabled();
  await expect(secretaria.getByRole('link', { name: 'Cadastrar o ano letivo' })).toHaveCount(0);

  const page = await entrar(browser, 'direcao');
  await page.goto('/turmas/nova');
  await page.getByRole('link', { name: 'Cadastrar o ano letivo' }).click();
  await page.getByRole('button', { name: 'Novo ano letivo' }).first().click();
  const janela = page.getByRole('dialog');
  const ano = hoje().slice(0, 4);
  await janela.getByLabel('Ano letivo').fill(ano);
  await janela.getByLabel('Início das aulas').fill(`${ano}-01-01`);
  await janela.getByLabel('Fim das aulas').fill(`${ano}-12-31`);
  await janela.getByRole('button', { name: 'Salvar ano letivo' }).click();
  await expect(janela).toHaveCount(0);
});

test('secretaria cadastra aluno menor com responsável e a turma', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/alunos/novo');
  await page.getByLabel('Nome completo').fill('Lara Exemplo');
  await page.getByLabel('Data de nascimento').fill(`${new Date().getFullYear() - 10}-01-15`);
  await page.getByRole('button', { name: 'Adicionar responsável novo' }).click();
  const resp = grupo(page, 'Responsável 1');
  await resp.getByLabel('Nome completo').fill('Rosa Exemplo');
  await resp.getByLabel('Telefone').pressSequentially('11900001234');
  await resp.getByLabel('Parentesco').selectOption('Mãe');
  await page.getByRole('button', { name: 'Salvar aluno' }).click();
  await expect(page.getByRole('heading', { name: 'Lara Exemplo' })).toBeVisible();
  await page.getByRole('button', { name: 'Definir idioma' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Idioma').selectOption('Inglês');
  await janela.getByLabel('Livro').selectOption({ label: 'Interchange Intro (A1)' });
  await janela.getByRole('button', { name: 'Salvar idioma' }).click();
  await expect(janela).toHaveCount(0);

  await page.goto('/turmas/nova');
  await page.getByLabel('Nome da turma').fill('Colômbia');
  await page.keyboard.press('Escape');
  await page.locator('main').getByLabel('Idioma', { exact: true }).selectOption('Inglês');
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Interchange Intro (A1)' });
  await page.getByLabel('Professor titular').selectOption('Teste professor');
  await page.getByLabel('Limite de alunos').fill('8');
  const h = grupo(page, 'Horário 1');
  await h.getByLabel('Dia').selectOption(dia);
  await h.getByLabel('Início').fill('00:00');
  await h.getByLabel('Fim').fill('01:00');
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByRole('heading', { name: 'Colômbia' })).toBeVisible();
  await page.getByLabel('Aluno para incluir').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Incluir na turma' }).click();
  await expect(page.getByRole('heading', { name: 'Alunos (1)' })).toBeVisible();
});

test('professor faz a chamada e a coordenação vê em outro computador', async ({ browser }) => {
  const page = await entrar(browser, 'professor');
  await page.goto(`/frequencia/1/${hoje()}`);
  await grupo(page, 'Lara Exemplo').getByLabel('Justificado').check();
  await grupo(page, 'Lara Exemplo').getByLabel('Justificativa').fill('Consulta');
  await page.getByLabel('Conteúdo da aula').fill('Unidade 1: apresentações');
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await expect(page.getByText('Aula dada', { exact: true })).toBeVisible();

  const outra = await entrar(browser, 'coordenacao');
  await outra.goto(`/frequencia/1/${hoje()}`);
  await expect(outra.getByText('Unidade 1: apresentações')).toBeVisible();
  await expect(outra.getByText('Consulta')).toBeVisible();
});

test('professor lança notas e a direção vê o boletim', async ({ browser }) => {
  const page = await entrar(browser, 'professor');
  await page.goto('/avaliacoes/1');
  await page.getByRole('link', { name: 'Unidades 1-2' }).click();
  const campos = grupo(page, 'Lara Exemplo').getByRole('textbox');
  for (const [i, v] of ['22,5', '20', '18', '14', '15'].entries()) await campos.nth(i).fill(v);
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(grupo(page, 'Lara Exemplo')).toContainText('Total: 89,5');
  await page.reload();
  await expect(campos.first()).toHaveValue('22,5');

  const direcao = await entrar(browser, 'direcao');
  await direcao.goto('/avaliacoes/1/boletim/1');
  await expect(direcao.locator('main')).toContainText('89,5');
});
