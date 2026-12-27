import { expect, test } from '@playwright/test';
import { entrarComo } from './apoio';

test('escola define os critérios do Espacio Joven pela tela', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.getByRole('link', { name: 'Definir critérios: Espacio Joven' }).click();
  const ativar = page.getByRole('button', { name: 'Ativar critérios' });
  await expect(ativar).toBeDisabled();
  const preencher = async (n: number, nome: string, pontos: string, minimo = '') => {
    await page.getByRole('button', { name: 'Adicionar critério' }).click();
    const c = page.getByRole('group', { name: `Critério ${n}` });
    await expect(c.getByRole('textbox')).toBeFocused();
    await c.getByRole('textbox').fill(nome);
    await c.getByLabel('Pontos').fill(pontos);
    await c.getByLabel('Mínimo').fill(minimo);
  };
  await preencher(1, 'Prueba escrita', '60', '70');
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByText('Até os pontos do critério.')).toBeVisible();
  await page.getByLabel('Mínimo').fill('36');
  await expect(page.getByText('Faltam 40')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByText('Rascunho salvo.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('tirar menos de 36 em Prueba escrita.')).toBeVisible();
  await preencher(2, 'Prueba oral', '40');
  await expect(page.getByText('Total completo')).toBeVisible();
  await ativar.click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ativar critérios' }).click();
  await expect(page.getByText('Versão 1 em uso')).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByText('Guess What')).toBeVisible();
  await expect(page.getByText('Espacio Joven')).toHaveCount(0);
});

test('avisa antes de perder alterações e permite descartar o rascunho', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/materiais/1/criterios');
  await page.getByRole('group', { name: 'Critério 1' }).getByLabel('Pontos').fill('30');
  await expect(page.getByText('Passou 5')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos materiais' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page).toHaveURL(/criterios$/);
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await page.getByRole('button', { name: 'Descartar rascunho' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar rascunho' }).click();
  await expect(page.getByText('Total completo')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos materiais' }).click();
  await expect(page).toHaveURL(/materiais$/);
});

test('professor só consulta', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/materiais/2/criterios');
  await expect(page.getByText('tirar menos de 20 em Prova escrita.')).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ativar critérios' })).toHaveCount(0);
  await page.goto('/materiais/5/criterios');
  await expect(page.getByText('Sem critérios em uso')).toBeVisible();
});
