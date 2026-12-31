import { expect, Page, test } from '@playwright/test';
import { entrarComo, SAUDACAO, semProblemas } from './apoio';

const sair = async (page: Page) => {
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.sessao = null;
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/entrar');
};

const entrar = async (page: Page, email: string, senha: string) => {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
};

test('defeito inesperado: a pessoa é avisada, e só o administrador vê a solução', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  // A direção dá o cargo a uma pessoa da equipe.
  await page.goto('/usuarios/5');
  await page.getByLabel('Nome de usuário').fill('adm.cca');
  await page.getByLabel('Cargo').selectOption('Administrador');
  await page.getByRole('button', { name: 'Salvar dados de acesso' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Dar acesso total' }).click();
  await expect(page.getByText('Cargo de acesso mudou para Administrador')).toBeVisible();
  // Algo quebra enquanto a direção usa a tela de alunos.
  await page.goto('/alunos');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => void Promise.reject(new TypeError('defeito de teste')));
  await expect(page.getByText(/Algo deu errado nesta tela/)).toBeVisible();
  await page.goto('/falhas');
  await expect(page.getByText(/não.*(permite|acesso|permissão)/i).first()).toBeVisible();
  await sair(page);

  await entrar(page, 'adm.cca', 'demo-cca-2027');
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
  // O cartão do dashboard: um incidente, e o gráfico só depois da primeira solução.
  const cartao = page.locator('cca-cartao-falhas');
  await expect(cartao.getByRole('link', { name: '1 Incidentes' })).toBeVisible();
  await expect(cartao.getByText('O gráfico aparece quando')).toBeVisible();
  await semProblemas(page);
  await cartao.getByRole('link', { name: '1 Incidentes' }).click();
  await expect(page).toHaveURL(/falhas\?situacao=ABERTA/);
  await expect(page.getByRole('heading', { name: 'Uma tela apresentou defeito' })).toBeVisible();
  await expect(page.getByText('Tela: Alunos')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Como resolver' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Colocar em andamento' }).click();
  await expect(page.getByText('Nenhum incidente à espera.')).toBeVisible();
  await page.getByRole('link', { name: '1 Em andamento' }).click();
  await expect(page.getByText(/está cuidando desde/)).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Voltar para incidentes' }).click();
  await expect(page.getByText('Nenhum incidente em andamento.')).toBeVisible();
  await page.getByRole('link', { name: '0 Em andamento' }).click();
  await expect(page).toHaveURL(/falhas$/);
  await page.getByRole('button', { name: 'Colocar em andamento' }).click();
  await expect(page.getByText(/está cuidando desde/)).toBeVisible();
  await page.getByRole('button', { name: 'Marcar como resolvida' }).click();
  await page.getByLabel('O que foi feito').fill('Página recarregada');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Confirmar solução' }).click();
  await expect(page.getByText('Nenhuma falha em aberto.')).toBeVisible();
  await page.getByText('Resolvidas (1)').click();
  await expect(page.getByText('Página recarregada')).toBeVisible();
  await semProblemas(page);
  // O resolvido entra no mês atual do gráfico.
  await page.goto('/dashboard');
  await expect(cartao.getByRole('link', { name: '1 Resolvidos' })).toBeVisible();
  await expect(cartao.locator('cca-grafico svg')).toBeVisible();
  await cartao.getByText('Ver em tabela').click();
  await expect(cartao.locator('tbody tr')).toHaveCount(12);
  await expect(cartao.locator('tbody tr').last()).toContainText('1');
  await semProblemas(page);
});
