import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import readXlsx from 'read-excel-file/node';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});
const confirmar = async (page: Page, palavra: string, botao: string) => {
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Confirme sua senha').fill('errada');
  await janela.getByLabel(`Digite ${palavra} para confirmar`).fill(palavra);
  await janela.getByRole('button', { name: botao }).click();
  await expect(janela.getByRole('alert')).toBeVisible();
  await semProblemas(page);
  await janela.getByLabel('Confirme sua senha').fill('demo-cca-2027');
  await janela.getByRole('button', { name: botao }).click();
  await expect(janela).toHaveCount(0);
};

test('backup: fazer agora, pedir restauração e cancelar', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/seguranca/backups');
  await page.getByRole('button', { name: 'Fazer backup agora' }).click();
  await expect(page.getByText('Manual', { exact: true }).first()).toBeVisible();
  await page
    .getByRole('button', { name: /^Restaurar: / })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pedir restauração' }).click();
  await expect(page.getByText('Preencha este campo.').first()).toBeVisible();
  await page.getByRole('dialog').getByLabel('Motivo').fill('Turma apagada por engano');
  await confirmar(page, 'RESTAURAR', 'Pedir restauração');
  await expect(page.getByText('Turma apagada por engano')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Cancelar restauração' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar restauração' }).click();
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible();
});

test('pedido de cópia: registra, baixa a planilha e conclui', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/seguranca/lgpd/novo');
  await page.getByLabel('O que a pessoa pediu').selectOption('Receber uma cópia');
  await page.getByRole('button', { name: 'Registrar pedido' }).click();
  await expect(page.getByText('Preencha este campo.').first()).toBeVisible();
  await page.getByLabel('Pessoa', { exact: true }).selectOption('2');
  await page.getByLabel('Quem pediu').fill('Paula Sales');
  await page.getByRole('button', { name: 'Registrar pedido' }).click();
  await expect(page.getByText('25/03/2027')).toBeVisible();
  await semProblemas(page);
  const [arquivo] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar dados em Excel' }).click(),
  ]);
  expect(arquivo.suggestedFilename()).toBe('dados-CCA0002-2027-03-10.xlsx');
  const conteudo = JSON.stringify(await readXlsx(await readFile((await arquivo.path())!)));
  expect(conteudo).toContain('Bruno Sales');
  await page.getByLabel('Resposta dada à pessoa').fill('Entregue em mãos.');
  await page.getByRole('button', { name: 'Marcar como atendido' }).click();
  await expect(page.getByText('Entregue em mãos.')).toBeVisible();
  await page.goto('/seguranca/lgpd');
  await expect(page.getByText('Atendido')).toBeVisible();
  await semProblemas(page);
});

test('apagar os dados: só de quem saiu, com senha e palavra', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/seguranca/lgpd/novo?aluno=2');
  await expect(page.getByLabel('Pessoa', { exact: true })).toHaveValue('2');
  await page.getByRole('button', { name: 'Registrar pedido' }).click();
  await expect(page.getByText(/Inative-o antes/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anonimizar' })).toHaveCount(0);
  const pedido = page.url();
  await page.goto('/alunos/2');
  await page.getByRole('button', { name: 'Inativar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Inativar' }).click();
  await expect(page.getByRole('button', { name: 'Reativar' })).toBeVisible();
  await page.goto(pedido);
  await page.getByRole('button', { name: 'Anonimizar' }).click();
  await confirmar(page, 'ANONIMIZAR', 'Anonimizar');
  await expect(page.getByRole('main')).not.toContainText('Bruno Sales');
  await page.goto('/alunos/2');
  await expect(page.getByRole('heading', { name: 'Anonimizado' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar dados' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reativar' })).toHaveCount(0);
  await semProblemas(page);
});

test('autorização de imagem: registrar e retirar', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos/2');
  await page.getByRole('button', { name: 'Registrar autorização' }).click();
  await page.getByRole('button', { name: 'Registrar autorização' }).click();
  await expect(page.getByText('Preencha este campo.').first()).toBeVisible();
  await page.getByLabel('Quem autoriza').selectOption('Paula Sales');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Registrar autorização' }).click();
  await expect(page.getByText(/Autorizada por Paula Sales em 10\/03\/2027/)).toBeVisible();
  await page.getByRole('button', { name: 'Retirar autorização' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Retirar autorização' }).click();
  await expect(page.getByText(/Retirada em 10\/03\/2027/)).toBeVisible();
});
