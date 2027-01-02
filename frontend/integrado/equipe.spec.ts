import { expect, test } from '@playwright/test';
import { entrar, hoje, semRecusas } from './apoio';

test.describe.configure({ mode: 'default' });
test.afterEach(() => semRecusas());

/** Começo de um PDF: o servidor confere o conteúdo, não o nome. */
const PDF = {
  name: 'pauta.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n'),
};

test('professor planeja, a coordenação pede ajuste e ele vê o comentário', async ({ browser }) => {
  const professor = await entrar(browser, 'professor');
  await professor.goto('/dashboard');
  await professor
    .getByRole('region', { name: 'Planejamentos pendentes' })
    .getByRole('link', { name: /Planejar: Colômbia/ })
    .first()
    .click();
  await professor.getByLabel('Conteúdo planejado').fill('Unidade 2: rotina');
  await professor.getByRole('button', { name: 'Salvar planejamento' }).click();
  await expect(professor.getByText('Planejada por Teste professor')).toBeVisible();

  const coordenacao = await entrar(browser, 'coordenacao');
  await coordenacao.goto(new URL(professor.url()).pathname);
  await coordenacao.getByLabel('Comentário', { exact: true }).fill('Inclua escuta.');
  await coordenacao.getByRole('button', { name: 'Pedir ajuste' }).click();
  await expect(coordenacao.getByText('Pede ajuste', { exact: true })).toBeVisible();
  await professor.reload();
  await expect(professor.getByText('Inclua escuta.')).toBeVisible();
});

test('direção publica comunicado com anexo e o professor abre e confirma', async ({ browser }) => {
  const direcao = await entrar(browser, 'direcao');
  await direcao.goto('/comunicados/novo');
  await direcao.getByLabel('Título').fill('Reunião geral');
  await direcao.getByLabel('Prioridade').selectOption('Urgente');
  await direcao.getByLabel('Data de publicação').fill(hoje());
  await direcao.getByLabel('Conteúdo').fill('Todos na sala 2.');
  await direcao.locator('input[type=file]').setInputFiles(PDF);
  await expect(direcao.getByRole('button', { name: /pauta\.pdf/ }).first()).toBeVisible();
  await direcao.getByRole('button', { name: 'Salvar comunicado' }).click();
  await expect(direcao.getByRole('heading', { name: 'Reunião geral' })).toBeVisible();

  const professor = await entrar(browser, 'professor');
  await professor.getByRole('button', { name: /^Notificações, não lidas/ }).click();
  await professor.getByRole('menuitem', { name: /Reunião geral/ }).click();
  const baixado = professor.waitForEvent('download');
  await professor.getByRole('button', { name: /pauta\.pdf/ }).click();
  expect((await baixado).suggestedFilename()).toBe('pauta.pdf');
  await professor.getByRole('button', { name: 'Confirmar leitura' }).click();
  await expect(professor.getByText(/Você confirmou a leitura em/)).toBeVisible();
  await direcao.reload();
  await expect(direcao.getByText(/1 de \d+ confirmaram/)).toBeVisible();
});

test('professor pede a prova impressa e a secretaria atende em outro computador', async ({
  browser,
}) => {
  const professor = await entrar(browser, 'professor');
  await professor.goto('/solicitacoes/nova');
  await professor.getByLabel('Livro', { exact: true }).selectOption({ label: 'Interchange Intro' });
  await professor.locator('.provas .tipo', { hasText: '3-4' }).first().click();
  await professor.getByLabel('Quantidade de cópias').fill('12');
  await professor.getByRole('button', { name: 'Enviar solicitação' }).click();
  await expect(professor).toHaveURL(/\/solicitacoes\/\d+$/);

  const secretaria = await entrar(browser, 'secretaria');
  await secretaria
    .locator('cca-cartao-solicitacoes')
    .getByRole('link', { name: /Imprimir prova 3-4/ })
    .click();
  await secretaria.getByRole('button', { name: 'Começar a atender' }).click();
  await secretaria.getByLabel('Escrever mensagem').fill('Deixo na sala.');
  await secretaria.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(secretaria.getByText('Deixo na sala.')).toBeVisible();
  await secretaria.getByRole('button', { name: 'Concluir' }).click();
  await expect(secretaria.getByRole('button', { name: 'Concluir' })).toHaveCount(0);
  await professor.reload();
  await expect(professor.getByText('Deixo na sala.')).toBeVisible();
});

test('presença na Conversation Club vira ponto no CCA Champions', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/conversation-club');
  await page.getByRole('button', { name: 'Novo encontro' }).first().click();
  const janela = page.getByRole('dialog');
  await expect(janela.locator('input').first()).toBeFocused();
  await janela.getByLabel('Início').fill('20:00');
  await janela.getByLabel('Fim').fill('21:00');
  await janela.getByLabel('Idioma').selectOption('Inglês');
  await janela.getByLabel('Professor').selectOption('Teste professor');
  await janela.getByLabel('Tema (opcional)').fill('Festas');
  await janela.getByRole('button', { name: 'Salvar encontro' }).click();
  await page.getByRole('link', { name: /^Presença: Festas/ }).click();
  await page.getByRole('combobox', { name: 'Pesquisar aluno' }).fill('lara');
  await page.getByRole('option', { name: 'Lara Exemplo' }).click();
  await expect(page.getByText('Presença de Lara Exemplo salva.')).toBeVisible();
  await page.getByRole('button', { name: 'Venceu a dinâmica: Lara Exemplo' }).click();
  await expect(page.getByText('15 pontos')).toBeVisible();

  const professor = await entrar(browser, 'professor');
  await professor.goto('/champions');
  await expect(professor.locator('main')).toContainText('Lara Exemplo');
  await expect(professor.locator('main')).toContainText('Colômbia');
});

test('secretaria define a Thematic Class e o professor lança a nota', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/thematic-class');
  await page.getByRole('button', { name: 'Definir dias' }).first().click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Data', { exact: true }).fill(hoje());
  await janela.getByRole('button', { name: 'Adicionar data' }).click();
  await janela.getByRole('checkbox', { name: 'Colômbia', exact: false }).check();
  await janela.getByLabel('Tema (opcional)').fill('Water');
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(page.getByText('Thematic Class salva.')).toBeVisible();

  const professor = await entrar(browser, 'professor');
  await professor.goto('/thematic-class/1');
  await professor.getByRole('button', { name: 'Editar' }).click();
  await professor.getByRole('dialog').getByLabel('3-4').check();
  await professor.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(professor.getByRole('dialog')).toHaveCount(0);
  await professor.locator('main').getByRole('textbox').first().fill('18');
  await professor
    .getByRole('button', { name: /^Salvar/ })
    .first()
    .click();
  await expect(professor.getByText(/CCA Champions/).first()).toBeVisible();
});

test('som das solicitações, tema e idioma ficam guardados na conta', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/solicitacoes');
  await page.getByRole('button', { name: /^Som/ }).click();
  await page.getByRole('button', { name: 'Usar tema escuro' }).click();
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Usar tema claro' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Som/ })).toContainText('desligado');
  await page.getByRole('button', { name: 'Usar tema claro' }).click();
  await page.waitForLoadState('networkidle');
});

test('o aviso chega na hora para quem está com o sistema aberto', async ({ browser }) => {
  const secretaria = await entrar(browser, 'secretaria');
  const lidas = secretaria.waitForResponse((r) => r.url().endsWith('/api/notificacoes'));
  await secretaria.goto('/dashboard');
  const { naoLidas } = await (await lidas).json();
  const direcao = await entrar(browser, 'direcao');
  await direcao.goto('/comunicados/novo');
  await direcao.getByLabel('Título').fill('Aviso ao vivo');
  await direcao.getByLabel('Data de publicação').fill(hoje());
  await direcao.getByLabel('Conteúdo').fill('Chega sem esperar.');
  await direcao.getByRole('button', { name: 'Salvar comunicado' }).click();
  // Bem antes dos 30 segundos da consulta de reserva.
  await expect(
    secretaria.getByRole('button', { name: `Notificações, não lidas: ${naoLidas + 1}` }),
  ).toBeVisible({ timeout: 5000 });
  semRecusas();
});
