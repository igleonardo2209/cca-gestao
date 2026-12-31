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
  await page.goto('/falhas');
  await expect(page.getByRole('heading', { name: 'Uma tela apresentou defeito' })).toBeVisible();
  await expect(page.getByText('Tela: Alunos')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Como resolver' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Marcar como resolvida' }).click();
  await page.getByLabel('O que foi feito').fill('Página recarregada');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Confirmar solução' }).click();
  await expect(page.getByText('Nenhuma falha em aberto.')).toBeVisible();
  await page.getByText('Resolvidas (1)').click();
  await expect(page.getByText('Página recarregada')).toBeVisible();
  await semProblemas(page);
});
