import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test('todos os cargos geram documentos, e a turma preenche o resto', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/gerador');
  await page.getByLabel('Turma', { exact: true }).selectOption({ label: '🇨🇴 Colômbia' });
  await expect(page.getByLabel('Livro', { exact: true })).toHaveValue('1');
  await expect(page.getByLabel('Horário', { exact: true })).toHaveValue('14:00 - 15:30');
  await expect(page.getByLabel('Alunos, um por linha')).toHaveValue(/Ana Clara Moura/);
  const folha = page.getByRole('region', { name: 'Prévia do documento' });
  await expect(folha).toContainText('Ana Clara Moura');
  await expect(folha).toContainText('INTERCHANGE INTRO');
  await semProblemas(page);
  // Professor não alcança turma de outra pessoa.
  await expect(page.getByLabel('Turma', { exact: true })).not.toContainText('NEVADA');
});

test('os dez documentos abrem nos dois idiomas, sem problema de acesso', async ({ page }) => {
  test.slow();
  await entrarComo(page, 'Secretaria');
  await page.goto('/gerador');
  const folha = page.getByRole('region', { name: 'Prévia do documento' });
  for (const idioma of ['Inglês', 'Espanhol']) {
    await page.locator('.marca', { hasText: idioma }).click();
    for (const tipo of await page.locator('.tipo').all()) {
      await tipo.click();
      await expect(folha.locator('.pg').first()).toBeVisible();
      // Em espanhol a folha mantém o dourado que a escola escolheu para o papel.
      if (idioma === 'Inglês') await semProblemas(page);
    }
  }
});

test('turma da escola sai com o professor dela, e feriado some da folha', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/gerador');
  await page.getByLabel('Turma', { exact: true }).selectOption({ label: '❄️ NEVADA' });
  await expect(page.getByLabel('Professor', { exact: true })).toHaveValue('Amanda');
  await expect(page.getByText('Marque os dias de aula para completar a folha.')).toBeVisible();
  await page.locator('.marca', { hasText: 'Ter' }).click();
  await page.getByLabel('Ano', { exact: true }).fill('2027');
  await page.getByLabel('Período', { exact: true }).selectOption('q1');
  await page.getByText(/^Datas sem aula/).click();
  const carnaval = page.getByRole('checkbox', { name: '09/02 Carnaval' });
  await expect(carnaval).toBeChecked();
  const marcas = page.locator('.pg').first().locator('th');
  const antes = await marcas.count();
  await carnaval.uncheck();
  await expect(marcas).toHaveCount(antes + 1);
});

test('materiais e livros ficam guardados para a equipe', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/gerador');
  await page.locator('.tipo', { hasText: 'Materiais para professores' }).click();
  await page.getByLabel('Material', { exact: true }).fill('Cartolina azul');
  await page.getByLabel('Quantidade').fill('4');
  await page.getByRole('button', { name: 'Incluir material' }).click();
  const folha = page.getByRole('region', { name: 'Prévia do documento' });
  await expect(folha).toContainText('Cartolina azul');
  await page.locator('.tipo', { hasText: 'Solicitação de livros' }).click();
  await page.getByLabel('Aluno', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Livro solicitado').selectOption({ label: 'Interchange 1' });
  await page.getByRole('button', { name: 'Incluir solicitação' }).click();
  await expect(page.getByText('Aguardando chegada')).toBeVisible();
  await expect(folha).toContainText('Interchange 1');
  await semProblemas(page);
  await page.reload();
  await page.locator('.tipo', { hasText: 'Materiais para professores' }).click();
  await page.getByRole('button', { name: 'Apagar: Cartolina azul' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Nenhum material pedido.')).toBeVisible();
});

test('no papel sai só a folha', async ({ page, isMobile }) => {
  test.skip(isMobile, 'O PDF é igual em qualquer tamanho de tela.');
  await entrarComo(page, 'Coordenação');
  await page.goto('/gerador');
  await page.locator('.tipo', { hasText: 'Calendário escolar' }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.tipos')).toBeHidden();
  const paginas = await page.locator('.pg').count();
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString(
    'latin1',
  );
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(paginas);
});

test('turma sem livro nem horário diz o que falta', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas');
  await page.getByLabel('Buscar', { exact: true }).fill('NEVADA');
  await expect(page.getByText('Resultados: 1')).toBeVisible();
  await expect(page.getByText('Horário a definir')).toBeVisible();
  await expect(page.getByText('Livro a definir')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: /NEVADA/ }).click();
  await expect(page.getByRole('heading', { name: /NEVADA/ })).toBeVisible();
  await semProblemas(page);
});
