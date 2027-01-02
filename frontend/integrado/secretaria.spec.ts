import { expect, Page, test } from '@playwright/test';
import writeXlsxFile from 'write-excel-file/node';
import { pdfFicticio } from '../e2e/pdf-ficticio';
import { entrar, entrarCom, hoje, semRecusas } from './apoio';

test.afterEach(() => semRecusas());

test('correção de presença: professor pede, coordenação aprova', async ({ browser }) => {
  const professor = await entrar(browser, 'professor');
  await professor.goto(`/frequencia/1/${hoje()}`);
  await professor.getByRole('button', { name: 'Pedir correção' }).click();
  await professor.getByRole('group', { name: 'Lara Exemplo' }).getByLabel('Presente').check();
  await professor.getByLabel('Motivo da correção').fill('Chegou atrasada');
  await professor.getByRole('button', { name: 'Enviar para a coordenação' }).click();
  await expect(professor.getByText('Aguardando a coordenação')).toBeVisible();

  const page = await entrar(browser, 'coordenacao');
  await page.goto('/frequencia');
  const pedido = page.locator('cca-lista-correcoes li', { hasText: 'Lara Exemplo' });
  await expect(pedido).toContainText('de Justificado para Presente');
  await pedido.getByRole('button', { name: 'Aprovar' }).click();
  await expect(pedido).toHaveCount(0);
  await professor.reload();
  await expect(professor.getByText('Aprovada: Teste coordenacao')).toBeVisible();
});

test('foto do aluno aparece no mural e pode ser removida', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/alunos/1');
  await page.locator('main input[type=file]').setInputFiles('public/favicon.png');
  await page.getByRole('dialog').getByRole('button', { name: 'Usar esta foto' }).click();
  await expect(page.getByText('Foto salva.')).toBeVisible();
  const professor = await entrar(browser, 'professor');
  await professor.goto('/mural');
  await expect(professor.locator('main cca-avatar img').first()).toBeVisible();
  await page.goto('/alunos/1');
  await page.getByRole('button', { name: 'Remover foto' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remover foto' }).click();
  await expect(page.locator('cca-foto-perfil img')).toHaveCount(0);
});

test('importa alunos da planilha', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/alunos/importacao');
  const t = (value: string) => ({ value, type: String });
  await page.getByLabel('Planilha preenchida').setInputFiles({
    name: 'alunos.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await writeXlsxFile([
      [t('Nome completo'), t('Data de nascimento'), t('CPF')],
      [t('Planilha Um'), t('31/05/1990'), null],
      [t('Planilha Dois'), t('31/02/1990'), null],
    ]).toBuffer(),
  });
  await expect(page.getByText('Prontos para importar: 1 de 2.')).toBeVisible();
  await page.getByRole('button', { name: 'Importar alunos (1)' }).click();
  await expect(page.getByText('Alunos importados: 1')).toBeVisible();
});

test('emite declaração e contrato numerados', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/alunos/1');
  await page.getByRole('link', { name: 'Emitir documento' }).click();
  await expect(page.locator('cca-folha-documento')).toContainText('Lara Exemplo');
  await page.getByRole('button', { name: 'Emitir e numerar' }).click();
  await expect(page.locator('cca-folha-documento')).toContainText('Nº 0001/');

  await page.goto('/matriculas/novo?aluno=1');
  await page.getByLabel('CPF do responsável').fill('111.444.777-35');
  await page.getByLabel('Desconto (R$)').fill('50');
  await page.getByLabel('Valor do livro (R$)').fill('250,50');
  await page.getByRole('button', { name: 'Conferir contrato' }).click();
  const folha = page.locator('cca-folha-contrato');
  await expect(folha).toContainText('R$ 149,90');
  await page.getByRole('button', { name: 'Emitir e numerar' }).click();
  await expect(folha).toContainText('Nº 0001/');
  await page.getByRole('button', { name: 'Registrar assinatura' }).click();
  const janela = page.getByRole('dialog');
  await janela.locator('input[type=file]').setInputFiles('public/favicon.png');
  await expect(janela.getByText('favicon.png').first()).toBeVisible();
  await janela.getByRole('button', { name: 'Salvar assinatura' }).click();
  await expect(janela).toHaveCount(0);
});

async function enviarPdf(page: Page, botao: string, nome: string): Promise<void> {
  const escolha = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: botao }).click();
  const arquivo = { name: nome, mimeType: 'application/pdf', buffer: pdfFicticio(2) };
  await (await escolha).setFiles(arquivo);
  await expect(page.getByText(nome)).toBeVisible();
}

test('PDFs do livro, da prova e do gabarito, com a numeração das páginas', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/materiais/1');
  await page
    .locator('cca-pdf-do-livro input[type=file]')
    .setInputFiles({ name: 'livro.pdf', mimeType: 'application/pdf', buffer: pdfFicticio(12) });
  await expect(page.getByText('livro.pdf')).toBeVisible();
  await page.getByLabel('Folha do PDF com a página 1').fill('3');
  await page.getByLabel('Folha do PDF com a página 1').press('Tab');
  await expect(page.getByText('Numeração salva.')).toBeVisible();
  await enviarPdf(page, 'Enviar PDF: Unidades 3-4', 'prova-3-4.pdf');
  await enviarPdf(page, 'Enviar PDF: Gabarito, Unidades 3-4', 'gabarito-3-4.pdf');

  const professor = await entrar(browser, 'professor');
  await professor.goto('/materiais/1');
  await professor.getByRole('button', { name: 'Ver gabarito: Unidades 3-4' }).click();
  await expect(professor.getByRole('dialog').locator('img').first()).toBeVisible();
  await professor.goto('/gerador?livro=1');
  await professor.getByLabel('Ou digite as páginas').fill('1-2');
  const aba = professor.waitForEvent('popup');
  await professor.getByRole('button', { name: 'Imprimir páginas marcadas' }).click();
  await aba;
});

test('acesso novo: senha provisória, troca obrigatória e entrada', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/funcionarios/novo');
  await page.getByLabel('Nome completo').fill('Nina Exemplo');
  await page.getByLabel('Cargo').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Criar acesso' }).click();
  await expect(page.getByLabel('Pessoa').locator('option:checked')).toHaveText(/Nina Exemplo/);
  await page.getByLabel('E-mail').fill('nina@teste.local');
  await page.getByLabel('Cargo').selectOption('Secretaria');
  await page.getByRole('button', { name: 'Criar acesso' }).click();
  await page.getByLabel('Confirme sua senha').fill('uma-senha-de-teste');
  await page.getByRole('dialog').getByRole('button', { name: 'Criar acesso' }).click();
  const senha = await page.getByRole('dialog').locator('code').innerText();
  await page.getByRole('button', { name: 'Já anotei' }).click();

  const nina = await entrarCom(browser, 'nina@teste.local', senha);
  await expect(nina.getByRole('heading', { name: 'Crie uma nova senha' })).toBeVisible();
  await nina.getByLabel('Senha atual').fill(senha);
  await nina.getByLabel('Nova senha', { exact: true }).fill('uma senha bem longa');
  await nina.getByLabel('Repita a nova senha').fill('uma senha bem longa');
  await nina.getByRole('button', { name: 'Salvar nova senha' }).click();
  await nina.getByRole('button', { name: 'Pular tutorial' }).click();
  await expect(nina.getByRole('heading', { name: /, Nina/ })).toBeVisible();
  await nina.locator('header button.usuario').click();
  await nina.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(nina).toHaveURL(/\/entrar/);
});

test('configurações da escola valem para todos; TV, relatório e busca', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/configuracoes/regras');
  await page.getByLabel('Vagas sugeridas por turma').fill('12');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Configurações salvas.')).toBeVisible();
  const secretaria = await entrar(browser, 'secretaria');
  await secretaria.goto('/turmas/nova');
  await expect(secretaria.getByLabel('Limite de alunos')).toHaveValue('12');

  const tv = await entrar(browser, 'painel');
  await tv.goto('/paineis/tela?painel=champions');
  // No começo do trimestre, a semana de hoje ainda conta no anterior.
  await tv.getByLabel('Período do ranking').selectOption('Geral');
  await expect(tv.getByText('Lara').first()).toBeVisible();

  await page.goto('/relatorios/alunos');
  const baixado = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar Excel' }).click();
  expect((await baixado).suggestedFilename()).toMatch(/\.xlsx$/);
  await page.getByRole('combobox', { name: 'Busca geral' }).fill('lara');
  await page.getByRole('option', { name: /Lara Exemplo/ }).click();
  await expect(page).toHaveURL(/\/alunos\/1$/);
});
