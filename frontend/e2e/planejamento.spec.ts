import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});
const trocarPara = async (page: Page, cargo: string) => {
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    b.sessao = null;
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
  });
  await entrarComo(page, cargo);
};

test('professor planeja, coordenação pede ajuste e o professor atende', async ({ page }) => {
  await entrarComo(page, 'Professor');
  const pendentes = page.getByRole('region', { name: 'Planejamentos pendentes' });
  await pendentes.getByRole('link', { name: /Planejar: Intro Tarde/ }).click();
  await expect(page.getByLabel('Material utilizado')).toHaveValue('Interchange Intro');
  await page.getByRole('button', { name: 'Salvar planejamento' }).click();
  await expect(page.getByText('Preencha este campo.')).toBeVisible();
  await page.getByLabel('Conteúdo planejado').fill('Unidade 3: rotina');
  await page.getByLabel('Objetivos').fill('Falar da própria rotina.');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar planejamento' }).click();
  await expect(page.getByText('Planejada por Daniel Nunes')).toBeVisible();
  const url = page.url();

  await trocarPara(page, 'Coordenação');
  await page.goto(url);
  await expect(page.getByLabel('Conteúdo planejado')).toHaveCount(0);
  await expect(page.getByText('Unidade 3: rotina')).toBeVisible();
  await page.getByRole('button', { name: 'Pedir ajuste' }).click();
  await expect(page.getByText('Preencha este campo.')).toBeVisible();
  await page.getByLabel('Comentário', { exact: true }).fill('Inclua uma atividade de escuta.');
  await page.getByRole('button', { name: 'Pedir ajuste' }).click();
  await expect(page.getByText('Pede ajuste', { exact: true })).toBeVisible();
  await expect(page.getByText('Preencha este campo.')).toHaveCount(0);
  await semProblemas(page);

  await trocarPara(page, 'Professor');
  await page
    .getByRole('region', { name: 'Planejamentos pendentes' })
    .getByRole('link', { name: 'Intro Tarde, Segunda-feira, 15 de março', exact: true })
    .click();
  await expect(page.getByText('Inclua uma atividade de escuta.')).toBeVisible();
  await page.getByLabel('Atividades planejadas').fill('Áudio da página 20 e diálogo.');
  await page.getByRole('button', { name: 'Salvar planejamento' }).click();
  await expect(page.getByText('Ajustada', { exact: true })).toBeVisible();
  await page.getByText('Alterações (1)').click();
  await expect(page.getByText('Atividades planejadas, antes:')).toBeVisible();
  await semProblemas(page);
});

test('semana: navega, filtra e mantém a escolha ao recarregar', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/planejamento');
  await expect(
    page.getByRole('heading', { name: 'Semana de 08/03/2027 a 13/03/2027' }),
  ).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Semana seguinte' }).click();
  await expect(
    page.getByRole('heading', { name: 'Semana de 15/03/2027 a 20/03/2027' }),
  ).toBeVisible();
  await page.getByLabel('Turma', { exact: true }).selectOption('Intro Tarde');
  await page.getByLabel('Situação').selectOption('Sem planejamento');
  const aulas = page.locator('section section li');
  await expect(aulas).toHaveCount(2);
  await page.reload();
  await expect(aulas).toHaveCount(2);
  // A coordenação não planeja: não há o que abrir numa aula sem planejamento.
  await expect(aulas.getByRole('link')).toHaveCount(0);
  await page.getByLabel('Situação').selectOption('Ajustada');
  await expect(page.getByText('Nenhuma aula nesta semana com estes filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Voltar para esta semana' }).click();
  await expect(
    page.getByRole('heading', { name: 'Semana de 08/03/2027 a 13/03/2027' }),
  ).toBeVisible();
});

test('o planejado aparece na chamada, separado do que foi ensinado', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await expect(page.getByRole('link', { name: 'Ver planejamento' })).toBeVisible();
  await page.goto('/frequencia/1/2027-03-10');
  await expect(page.getByRole('heading', { name: 'Planejamento da aula' })).toBeVisible();
  await expect(page.getByText('Conteúdo planejado')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: 'Abrir planejamento' }).click();
  await page.getByLabel('Objetivos').fill('Outro objetivo');
  await page.getByRole('link', { name: 'Aula seguinte' }).click();
  // Sair com texto por salvar pede confirmação.
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sair sem salvar' }).click();
  await expect(page).toHaveURL(/2027-03-15$/);
  await expect(page.getByLabel('Objetivos')).toHaveValue('');
});
