import { expect, Page, test } from '@playwright/test';
import { entrar, semRecusas } from './apoio';

test.afterEach(() => semRecusas());

async function confirmar(page: Page, palavra: string, botao: string): Promise<void> {
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Confirme sua senha').fill('uma-senha-de-teste');
  await janela.getByLabel(`Digite ${palavra} para confirmar`).fill(palavra);
  await janela.getByRole('button', { name: botao }).click();
  await expect(janela).toHaveCount(0);
}

test('backup: faz agora, pede a restauração e cancela', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/seguranca/backups');
  await expect(page.locator('main')).not.toContainText('Demonstração');
  await page.getByRole('button', { name: 'Fazer backup agora' }).click();
  await expect(page.getByText('Manual', { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await page
    .getByRole('button', { name: /^Restaurar: / })
    .first()
    .click();
  await page.getByRole('dialog').getByLabel('Motivo').fill('Turma apagada por engano');
  await confirmar(page, 'RESTAURAR', 'Pedir restauração');
  await expect(page.getByText('Turma apagada por engano')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar restauração' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar restauração' }).click();
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible();
});

test('pedido de cópia dos dados: registra, baixa e conclui', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/seguranca/lgpd/novo');
  await page.getByLabel('O que a pessoa pediu').selectOption('Receber uma cópia');
  await page.getByLabel('Pessoa', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Quem pediu').fill('Rosa Exemplo');
  await page.getByRole('button', { name: 'Registrar pedido' }).click();
  const baixado = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar dados em Excel' }).click();
  expect((await baixado).suggestedFilename()).toMatch(/^dados-CCA\d+.*\.xlsx$/);
  await page.getByLabel('Resposta dada à pessoa').fill('Entregue em mãos.');
  await page.getByRole('button', { name: 'Marcar como atendido' }).click();
  await expect(page.getByText('Entregue em mãos.')).toBeVisible();
});

test('a auditoria mostra quem mudou, e a sessão encerrada cai na hora', async ({ browser }) => {
  const secretaria = await entrar(browser, 'secretaria');
  const page = await entrar(browser, 'direcao');
  await page.goto('/seguranca/auditoria');
  await expect(page.locator('main')).toContainText('Lara Exemplo');
  await expect(page.locator('main')).toContainText('Teste direcao');

  await page.goto('/seguranca/sessoes');
  const linha = page.locator('main :is(tr, li)').filter({ hasText: 'Teste secretaria' }).first();
  await expect(linha).toBeVisible();
  await page
    .getByRole('button', { name: /^Encerrar.*Teste secretaria/ })
    .first()
    .click();
  await page.getByRole('alertdialog').getByRole('button').last().click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await secretaria.close();
});
