import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

// Com os dados do link da equipe: três turmas de teste já passaram de 80% do livro.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('CCA_EXEMPLOS'));
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});

test('secretaria solicita o próximo livro, corrige e desfaz', async ({ page }) => {
  test.slow();
  await entrarComo(page, 'Secretaria');
  const cartao = page.locator('cca-cartao-proximo-livro');
  await expect(cartao.getByText('Precisam solicitar: 15')).toBeVisible();
  await semProblemas(page);
  await page.goto('/materiais');
  await page.getByRole('link', { name: 'Solicitação de Livro' }).click();
  const filtros = page.locator('.numeros button');
  await expect(filtros).toHaveText([/15\s*Precisam solicitar/, /0\s*Livro solicitado/]);
  await semProblemas(page);

  await page.getByLabel('Buscar', { exact: true }).fill('Davi Teste Cardoso');
  await page.getByRole('button', { name: 'Solicitar livro: Davi Teste Cardoso' }).click();
  const janela = page.getByRole('dialog');
  const livro = janela.getByLabel('Próximo livro');
  await expect(livro.locator('option:checked')).toHaveText('Espacio Joven A2.1');
  await expect(livro.locator('option')).toHaveCount(4);
  // Depois de um nivelamento: outro livro, fora da sequência.
  await livro.selectOption('Espacio Joven B1.1');
  await expect(janela.getByText(/Diferente da sequência da turma/)).toBeVisible();
  await expect(janela.getByLabel('Data do pedido')).toHaveValue('2027-03-10');
  await janela.getByRole('button', { name: 'Confirmar solicitação' }).click();
  await expect(janela.getByText('Informe um valor em reais, como 169,00.')).toBeVisible();
  await janela.getByLabel('Valor pago').fill('189,90');
  await janela.getByLabel('Data do pedido').fill('2027-03-11');
  await janela.getByLabel('Quem pagou').selectOption('Outro nome (escrever)');
  await janela.getByLabel('Nome de quem pagou').fill('Tia de Teste');
  await janela.getByLabel('Forma de pagamento').selectOption('Cartão de crédito');
  await expect(janela.getByText('Informe uma data válida, até hoje.')).toBeVisible();
  await janela.getByLabel('Data do pedido').fill('2027-03-09');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Confirmar solicitação' }).click();
  await expect(filtros).toHaveText([/14\s*Precisam solicitar/, /1\s*Livro solicitado/]);

  await filtros.nth(1).click();
  const lista = page.locator('cca-tabela');
  for (const texto of ['Espacio Joven B1.1', 'R$ 189,90', 'Tia de Teste', '09/03/2027'])
    await expect(lista.getByText(texto).first()).toBeVisible();
  await semProblemas(page);

  await lista.getByRole('link', { name: 'Davi Teste Cardoso' }).click();
  const ficha = page.locator('cca-livros-do-aluno');
  await expect(ficha.getByText('Livro solicitado', { exact: true })).toBeVisible();
  await expect(ficha.getByText(/Cartão de crédito · pago por Tia de Teste/)).toBeVisible();
  await semProblemas(page);
  await ficha.getByRole('button', { name: /^Corrigir/ }).click();
  await expect(janela.getByLabel('Nome de quem pagou')).toHaveValue('Tia de Teste');
  await livro.selectOption('Espacio Joven A2.2');
  await janela.getByLabel('Valor pago').fill('150');
  await janela.getByRole('button', { name: 'Salvar correção' }).click();
  await expect(ficha.getByText(/R\$ 150,00/)).toBeVisible();
  await expect(ficha.getByText('Espacio Joven A2.2')).toBeVisible();
  await ficha.getByRole('button', { name: /^Corrigir/ }).click();
  await janela.getByRole('button', { name: 'Desfazer solicitação' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Desfazer solicitação' }).click();
  await expect(ficha.getByText('Precisa solicitar')).toBeVisible();
  await expect(ficha.getByText('90% do Espacio Joven A1 feito')).toBeVisible();
});

test('no dashboard, o pedido sai da lista na hora', async ({ page }) => {
  await entrarComo(page, 'Direção');
  const cartao = page.locator('cca-cartao-proximo-livro');
  await cartao
    .getByRole('button', { name: /^Solicitar livro/ })
    .first()
    .click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Valor pago').fill('0');
  await janela.getByLabel('Forma de pagamento').selectOption('Dinheiro');
  await janela.getByRole('button', { name: 'Confirmar solicitação' }).click();
  await expect(cartao.getByText('Precisam solicitar: 14')).toBeVisible();
  await expect(cartao.getByText('Livros solicitados: 1')).toBeVisible();
  const turma = cartao.locator('cca-turma-no-fim').first();
  await expect(turma.locator('li')).toHaveCount(3);
  await turma.getByRole('button', { name: /^Ver mais/ }).click();
  await expect(turma.locator('li')).toHaveCount(4);
  await semProblemas(page);
});

test('coordenação e professor não veem a lista nem o pagamento', async ({ page }) => {
  for (const cargo of ['Coordenação', 'Professor'] as const) {
    await entrarComo(page, cargo);
    await expect(page.locator('cca-cartao-proximo-livro')).toHaveCount(0);
    await page.goto('/materiais');
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Solicitação de Livro' })).toHaveCount(0);
    await page.goto('/materiais/solicitacao-de-livro');
    await expect(page.locator('.numeros')).toHaveCount(0);
    await page.evaluate(() => localStorage.clear());
  }
});
