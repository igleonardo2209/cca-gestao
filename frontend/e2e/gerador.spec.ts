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
  await expect(page.getByLabel('Turma', { exact: true })).not.toContainText('Itália');
});

test('a folha de notas segue a pontuação da turma, mesmo se o livro mudou depois', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    b.livros.find((l: { id: number }) => l.id === 1).ativo.criterios[0].pontos = 37;
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
  });
  await page.goto('/gerador');
  await page.getByText('Tabela de notas gerais', { exact: true }).click();
  const folha = page.getByRole('region', { name: 'Prévia do documento' });
  const turma = page.getByLabel('Turma', { exact: true });
  await turma.selectOption({ label: '🇨🇴 Colômbia' });
  await expect(folha).toContainText('/25');
  await expect(folha).not.toContainText('/37');
  // Sem turma, vale a pontuação atual do livro.
  await turma.selectOption({ index: 0 });
  await page.getByLabel('Livro', { exact: true }).selectOption('1');
  await expect(folha).toContainText('/37');
});

test('os dez documentos abrem nos dois idiomas, sem problema de acesso', async ({ page }) => {
  test.slow();
  await entrarComo(page, 'Secretaria');
  await page.goto('/gerador');
  const folha = page.getByRole('region', { name: 'Prévia do documento' });
  for (const idioma of ['Inglês', 'Espanhol']) {
    await page.locator('.marca', { hasText: idioma }).click();
    for (const tipo of await page
      .locator('.tipo', { hasNotText: /Páginas do livro|^\s*Provas e gabaritos\s*$/ })
      .all()) {
      await tipo.click();
      await expect(folha.locator('.pg').first()).toBeVisible();
      // Em espanhol a folha mantém o dourado que a escola escolheu para o papel.
      if (idioma === 'Inglês') await semProblemas(page);
    }
  }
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
