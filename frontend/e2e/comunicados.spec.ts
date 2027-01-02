import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  // Quarta-feira.
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});

test('direção publica com anexo, professor confirma e a direção vê quem leu', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/comunicados/novo');
  await page.getByRole('button', { name: 'Salvar comunicado' }).click();
  await expect(page.getByLabel('Título')).toBeFocused();
  await page.getByLabel('Título').fill('Reunião geral');
  await page.getByLabel('Prioridade').selectOption('Urgente');
  await page.getByLabel('Data de publicação').fill('2027-03-09');
  await page.getByLabel('Conteúdo').fill('Todos na sala 2, às 18h.');
  await page.getByRole('button', { name: 'Salvar comunicado' }).click();
  await expect(page.getByText('A data precisa ser de hoje em diante.')).toBeVisible();
  await semProblemas(page);
  await page.getByLabel('Data de publicação').fill('2027-03-10');
  await page.locator('input[type=file]').setInputFiles({
    name: 'pauta.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  });
  await expect(page.getByRole('button', { name: /pauta\.pdf/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Salvar comunicado' }).click();
  await expect(page.getByRole('heading', { name: 'Reunião geral' })).toBeVisible();
  await expect(page.getByText('0 de 3 confirmaram')).toBeVisible();
  await semProblemas(page);
  const endereco = page.url();

  await entrarDeNovo(page, 'Professor');
  await page.getByRole('button', { name: /^Notificações, não lidas/ }).click();
  await expect(page.getByRole('menuitem', { name: /Reunião geral/ })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('menuitem', { name: /Reunião geral/ }).click();
  await expect(page).toHaveURL(endereco);
  await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);
  await expect(page.getByText('Confirmações de leitura')).toHaveCount(0);
  await page.getByRole('button', { name: 'Confirmar leitura' }).click();
  await expect(page.getByText(/Você confirmou a leitura em/)).toBeVisible();
  await semProblemas(page);

  await entrarDeNovo(page, 'Direção');
  await page.goto(endereco);
  await expect(page.getByText('1 de 3 confirmaram')).toBeVisible();
  await page.getByRole('link', { name: 'Editar' }).click();
  await expect(page.getByLabel('Data de publicação')).toBeDisabled();
  await page.clock.setFixedTime(new Date('2027-03-10T15:00:00'));
  await page.getByLabel('Conteúdo').fill('Todos na sala 3, às 18h.');
  await page.getByRole('button', { name: 'Salvar comunicado' }).click();
  await expect(page.getByText('Leu antes da edição')).toBeVisible();
  await page.getByRole('button', { name: 'Excluir comunicado' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir comunicado' }).click();
  await expect(page.getByText('Comunicado excluído.')).toBeVisible();
  await expect(page.locator('main').getByText('Reunião geral')).toHaveCount(0);
});

test('lista filtra por prioridade, leitura e busca', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/comunicados');
  const itens = page.locator('cca-lista-comunicados li');
  await expect(itens).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Novo comunicado' })).toHaveCount(0);
  await semProblemas(page);
  await page.getByLabel('Prioridade').selectOption('Urgente');
  await expect(itens).toHaveCount(1);
  await itens.first().getByRole('link').click();
  await page.getByRole('button', { name: 'Confirmar leitura' }).click();
  await expect(page.getByText('Leitura confirmada.')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Ler o próximo/ })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: 'Voltar aos comunicados' }).click();
  await expect(page.getByRole('heading', { name: 'Já publicados' })).toBeVisible();
  await page.getByRole('button', { name: /^Para ler/ }).click();
  await expect(page).toHaveURL(/mostrar=PARA_LER/);
  await expect(itens).toHaveCount(2);
  await expect(itens.first()).toContainText('registrem a presença');
  await page.getByLabel('Buscar por título ou autor').fill('energia');
  await expect(page.getByText('Nenhum comunicado com estes filtros.')).toBeVisible();
});

test('central: marcar, filtrar, marcar todas e preferências', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/notificacoes');
  const itens = page.locator('cca-lista-notificacoes li');
  await expect(itens.first()).toBeVisible();
  await semProblemas(page);
  const antes = await page.locator('li.nova').count();
  await page
    .getByRole('button', { name: /^Marcar como lida/ })
    .first()
    .click();
  await expect(page.locator('li.nova')).toHaveCount(antes - 1);
  await page
    .getByRole('button', { name: /^Marcar como não lida/ })
    .first()
    .click();
  await expect(page.locator('li.nova')).toHaveCount(antes);
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible();
  await page.getByRole('button', { name: /^Alertas acadêmicos \d/ }).click();
  await expect(itens.filter({ hasText: 'precisa de atenção' }).first()).toBeVisible();
  await expect(itens.filter({ hasText: 'omunicado' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Marcar todas como lidas' }).click();
  await expect(page.locator('li.nova')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Notificações', exact: true })).toBeVisible();
  await page.getByText('Quero ser avisado sobre').click();
  await semProblemas(page);
  await page.getByLabel('Alertas acadêmicos').uncheck();
  await expect(page.getByText('Preferências salvas.')).toBeVisible();
  await page.reload();
  await page.getByText('Quero ser avisado sobre').click();
  await expect(page.getByLabel('Alertas acadêmicos')).not.toBeChecked();
});

test('sino: não lidas em destaque, urgente primeiro, e lidas sem destaque', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.getByRole('button', { name: /^Notificações, não lidas/ }).click();
  await expect(page.getByRole('menuitem').first()).toContainText('Comunicado urgente');
  const novas = page.locator('.menu-avisos .nova');
  await expect(novas).toHaveCount(5);
  await semProblemas(page);
  // Clicar abre o assunto; no sino, a mensagem continua, sem o destaque.
  await page.getByRole('menuitem', { name: /Comunicado urgente/ }).click();
  await expect(page).toHaveURL(/comunicados\/\d+/);
  await page.getByRole('button', { name: /^Notificações, não lidas: 4/ }).click();
  await expect(novas).toHaveCount(4);
  const lida = page.getByRole('menuitem', { name: /Comunicado urgente/ });
  await expect(lida).toBeVisible();
  await expect(lida).not.toHaveClass(/nova/);
  await page.getByRole('menuitem', { name: 'Marcar todas como lidas' }).click();
  await expect(page.getByRole('button', { name: 'Notificações', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Notificações', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: /Comunicado urgente/ })).toBeVisible();
  await expect(novas).toHaveCount(0);
  await semProblemas(page);
});

test('direção vê na lista quantos confirmaram e separa os agendados', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/comunicados');
  const itens = page.locator('cca-lista-comunicados li');
  await expect(itens.filter({ hasText: '0 de 3 confirmaram' }).first()).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: /^Agendados/ }).click();
  await expect(itens).toHaveCount(1);
  await expect(itens).toContainText('Semana cultural');
});

test('dashboard mostra notificações novas e comunicados', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await expect(page.getByRole('heading', { name: 'Notificações e alertas' })).toBeVisible();
  await expect(page.locator('main cca-lista-notificacoes li').first()).toBeVisible();
  await expect(page.locator('main cca-lista-comunicados li')).toHaveCount(3);
  await semProblemas(page);
});

async function entrarDeNovo(
  page: Parameters<typeof entrarComo>[0],
  cargo: Parameters<typeof entrarComo>[1],
) {
  await page.locator('header button.usuario').click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/entrar/);
  await entrarComo(page, cargo);
}
