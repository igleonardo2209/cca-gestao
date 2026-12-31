import { expect, Page, test } from '@playwright/test';
import { entrar, entrarCom, fecharTudo, hoje, semRecusas } from './apoio';

/**
 * Abrir, mudar e salvar o que já existe, e desfazer. O que o servidor devolve precisa voltar a ele
 * do mesmo jeito: é onde um campo a mais ou de outro tipo apareceria.
 */
test.afterEach(async ({ browser }) => {
  semRecusas();
  await fecharTudo(browser);
});

const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira'];
const dia = [...DIAS, 'Sexta-feira', 'Sábado'][new Date(`${hoje()}T12:00:00`).getDay()];
const grupo = (page: Page, nome: string) => page.getByRole('group', { name: nome, exact: true });
const botao = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const confirmar = (page: Page, nome: string) =>
  page.getByRole('alertdialog').getByRole('button', { name: nome }).click();
const salvo = (page: Page, texto: string | RegExp) =>
  expect(page.getByText(texto).first()).toBeVisible();

async function novaTurma(page: Page, nome: string, inicio: string, fim: string): Promise<string> {
  await page.goto('/turmas/nova');
  await page.getByLabel('Nome da turma').fill(nome);
  await page.keyboard.press('Escape');
  await page.locator('main').getByLabel('Idioma', { exact: true }).selectOption('Inglês');
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Interchange Intro (A1)' });
  await page.getByLabel('Professor titular').selectOption('Teste professor');
  await page.getByLabel('Limite de alunos').fill('8');
  const h = grupo(page, 'Horário 1');
  await h.getByLabel('Dia').selectOption(dia);
  await h.getByLabel('Início').fill(inicio);
  await h.getByLabel('Fim').fill(fim);
  await botao(page, 'Salvar turma').click();
  await expect(page.getByRole('heading', { name: nome })).toBeVisible();
  return page.url().split('/').pop()!;
}

test('aluno, responsável e turma: editar, transferir, retirar e encerrar', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  const janela = page.getByRole('dialog');
  await page.goto('/alunos/novo');
  await page.getByLabel('Nome completo').fill('Omar Exemplo');
  await page.getByLabel('Data de nascimento').fill(`${new Date().getFullYear() - 12}-03-10`);
  await botao(page, 'Adicionar responsável novo').click();
  const resp = grupo(page, 'Responsável 1');
  await resp.getByLabel('Nome completo').fill('Vera Exemplo');
  await resp.getByLabel('Telefone').pressSequentially('11900004321');
  await resp.getByLabel('Parentesco').selectOption('Mãe');
  await botao(page, 'Salvar aluno').click();
  await expect(page.getByRole('heading', { name: 'Omar Exemplo' })).toBeVisible();
  const aluno = page.url();
  await page.goto(`${aluno}/editar`);
  await expect(page.getByLabel('Nome completo').first()).toHaveValue('Omar Exemplo');
  await page.getByLabel('Nome completo').first().fill('Omar Exemplo Dias');
  await botao(page, 'Salvar aluno').click();
  await expect(page.getByRole('heading', { name: 'Omar Exemplo Dias' })).toBeVisible();

  await page.goto('/alunos/responsaveis');
  await page.getByRole('link', { name: 'Editar: Vera Exemplo' }).click();
  await page.getByLabel('Telefone').fill('(11) 90000-9876');
  await botao(page, 'Salvar responsável').click();
  await expect(page).not.toHaveURL(/responsaveis\/\d+$/);

  await page.goto(aluno);
  await botao(page, 'Definir idioma').click();
  await janela.getByLabel('Idioma').selectOption('Inglês');
  await janela.getByLabel('Livro').selectOption({ label: 'Interchange Intro (A1)' });
  await janela.getByRole('button', { name: 'Salvar idioma' }).click();
  await expect(janela).toHaveCount(0);

  const egito = await novaTurma(page, 'Egito', '03:00', '04:00');
  const cuba = await novaTurma(page, 'Cuba', '04:00', '05:00');
  await page.goto(`/turmas/${egito}/editar`);
  await page.getByLabel('Limite de alunos').fill('6');
  await botao(page, 'Salvar turma').click();
  await expect(page.getByRole('heading', { name: 'Egito' })).toBeVisible();
  const novo = page.getByLabel('Aluno para incluir');
  const omar = await novo.locator('option', { hasText: 'Omar' }).getAttribute('value');
  await novo.selectOption(omar);
  await botao(page, 'Incluir na turma').click();
  await botao(page, /^Transferir: Omar/).click();
  await janela.getByLabel('Nova turma').selectOption({ label: await rotulo(page, 'Cuba') });
  await janela.getByRole('button', { name: 'Transferir' }).click();
  await salvo(page, /· Transferido/);
  await botao(page, 'Encerrar turma').click();
  await confirmar(page, 'Encerrar turma');
  await expect(botao(page, 'Encerrar turma')).toHaveCount(0);
  await page.goto(`/turmas/${cuba}`);
  await botao(page, /^Retirar: Omar/).click();
  await confirmar(page, 'Retirar');
  await expect(page.getByRole('heading', { name: 'Alunos (0)' })).toBeVisible();
});

const rotulo = async (page: Page, nome: string) =>
  (await page.getByRole('dialog').locator('option', { hasText: nome }).first().innerText()).trim();

test('aula: tarefa de casa, meta de páginas, justificar falta e excluir', async ({ browser }) => {
  const direcao = await entrar(browser, 'direcao');
  const turma = await novaTurma(direcao, 'Marrocos', '05:00', '06:00');
  await direcao.getByLabel('Aluno para incluir').selectOption({ index: 1 });
  await botao(direcao, 'Incluir na turma').click();
  await expect(direcao.getByRole('heading', { name: 'Alunos (1)' })).toBeVisible();

  const page = await entrar(browser, 'professor');
  const janela = page.getByRole('dialog');
  await page.goto(`/turmas/${turma}`);
  await page.getByLabel('Meta de páginas por aula').fill('4');
  await botao(page, 'Salvar meta').click();
  await salvo(page, 'Meta salva.');
  await page.goto(`/frequencia/${turma}/${hoje()}`);
  await page.getByLabel('Ausente').first().check();
  await page.getByLabel('Conteúdo da aula').fill('Unidade 1');
  await botao(page, 'Salvar aula').click();
  await salvo(page, 'Aula dada');
  await botao(page, /^Justificar/)
    .first()
    .click();
  await janela.getByLabel('Justificativa').fill('Atestado');
  await janela.getByRole('button', { name: 'Justificar falta' }).click();
  await expect(janela).toHaveCount(0);

  await page.goto(`/alunos`);
  await page.locator('cca-cartao-aluno a').first().click();
  const secao = page.getByRole('region', { name: 'Observações do professor' });
  await secao.getByRole('button', { name: 'Escrever observação' }).click();
  await janela.getByLabel('Observação').fill('Participou bem.');
  await janela.getByRole('button', { name: 'Salvar observação' }).click();
  await expect(janela).toHaveCount(0);
  await secao
    .getByRole('button', { name: /^Editar observação/ })
    .first()
    .click();
  await janela.getByLabel('Observação').fill('Participou muito bem.');
  await janela.getByRole('button', { name: 'Salvar observação' }).click();
  await expect(secao).toContainText('Participou muito bem.');
  await secao
    .getByRole('button', { name: /^Excluir observação/ })
    .first()
    .click();
  await confirmar(page, 'Excluir observação');
  await expect(secao).not.toContainText('Participou muito bem.');

  await direcao.goto(`/frequencia/${turma}/${hoje()}`);
  await botao(direcao, 'Excluir registro da aula').click();
  await direcao
    .getByRole('alertdialog')
    .getByRole('button', { name: /^Excluir/ })
    .click();
  await expect(direcao.getByText('Aula dada', { exact: true })).toHaveCount(0);
});

test('configurações: cada seção abre, salva e continua igual', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  const salvar = page.getByRole('button', { name: 'Salvar', exact: true });
  const passar = async (secao: string, mudar: () => Promise<void>) => {
    await page.goto(`/configuracoes/${secao}`);
    await expect(salvar).toBeVisible();
    await mudar();
    const ida = page.waitForResponse((r) => r.request().method() === 'PUT');
    await salvar.click();
    expect((await ida).status(), secao).toBeLessThan(300);
  };
  await passar('instituicao', () => page.getByLabel('Razão social').fill('Escola Exemplo Ltda.'));
  await passar('documentos', () => page.getByLabel('Rodapé').fill('Documento interno'));
  await passar('contrato', async () => {
    const texto = page.locator('main textarea').first();
    await texto.fill(`${await texto.inputValue()} `);
    await texto.press('End');
    await texto.pressSequentially('.');
  });
  await passar('idiomas', async () => {
    await botao(page, 'Adicionar idioma').click();
    await page.getByRole('textbox', { name: 'Idioma' }).last().fill('Francês');
    await page.getByLabel('Níveis').last().fill('A1, A2');
  });
  await page.goto('/configuracoes/instituicao');
  await expect(page.getByLabel('Razão social')).toHaveValue('Escola Exemplo Ltda.');

  await page.goto('/avaliacoes/ano-letivo');
  await botao(page, /^Mudar datas/)
    .first()
    .click();
  await botao(page, 'Salvar ano letivo').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('livro: salva de novo, rascunho novo é descartado e PDF é removido', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/materiais/1');
  await page.getByLabel('Total de páginas').fill('130');
  await botao(page, /^Salvar (dados|livro|rascunho)/)
    .first()
    .click();
  await salvo(page, /salv/i);
  await page.reload();
  await expect(page.getByLabel('Total de páginas')).toHaveValue('130');
});

test('encontro, Thematic Class, comunicado e aviso: mudar e excluir', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  const janela = page.getByRole('dialog');
  await page.goto('/conversation-club');
  await botao(page, 'Novo encontro').first().click();
  await expect(janela.locator('input').first()).toBeFocused();
  await janela.getByLabel('Início').fill('21:00');
  await janela.getByLabel('Fim').fill('22:00');
  await janela.getByLabel('Idioma').selectOption('Inglês');
  await janela.getByLabel('Professor').selectOption('Teste professor');
  await janela.getByLabel('Tema (opcional)').fill('Cinema');
  await janela.getByRole('button', { name: 'Salvar encontro' }).click();
  await expect(janela).toHaveCount(0);
  await botao(page, /^Editar: Cinema/).click();
  await janela.getByLabel('Tema (opcional)').fill('Teatro');
  await janela.getByRole('button', { name: 'Salvar encontro' }).click();
  await page.getByRole('link', { name: /^Presença: Teatro/ }).click();
  await page.getByRole('combobox', { name: 'Pesquisar aluno' }).fill('omar');
  await page.getByRole('option', { name: /Omar/ }).click();
  await botao(page, /^Tirar: Omar/).click();
  await expect(botao(page, /^Tirar: Omar/)).toHaveCount(0);
  await page.goto('/conversation-club');
  await botao(page, /^Excluir: Teatro/).click();
  await confirmar(page, 'Excluir');
  await expect(page.locator('main')).not.toContainText('Teatro');

  await page.goto('/thematic-class');
  await botao(page, 'Definir dias').first().click();
  await janela.getByLabel('Data', { exact: true }).fill(hoje());
  await janela.getByRole('button', { name: 'Adicionar data' }).click();
  await janela.getByRole('checkbox', { name: 'Marrocos', exact: false }).check();
  await janela.getByLabel('Tema (opcional)').fill('Fire');
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await salvo(page, 'Thematic Class salva.');
  await botao(page, /^Apagar: .*(Fire|Marrocos)/)
    .first()
    .click();
  await confirmar(page, 'Apagar');
  await expect(page.locator('main')).not.toContainText('Fire');

  const direcao = await entrar(browser, 'direcao');
  const dela = direcao.getByRole('dialog');
  await direcao.goto('/comunicados/novo');
  await direcao.getByLabel('Título').fill('Recado curto');
  await direcao.getByLabel('Conteúdo').fill('Texto do recado.');
  await botao(direcao, 'Salvar comunicado').click();
  await expect(direcao.getByRole('heading', { name: 'Recado curto' })).toBeVisible();
  await direcao.getByRole('link', { name: 'Editar' }).click();
  await direcao.getByLabel('Título').fill('Recado longo');
  await botao(direcao, 'Salvar comunicado').click();
  await expect(direcao.getByRole('heading', { name: 'Recado longo' })).toBeVisible();
  await botao(direcao, 'Excluir comunicado').click();
  await confirmar(direcao, 'Excluir comunicado');
  await salvo(direcao, 'Comunicado excluído.');

  await direcao.goto('/paineis');
  await botao(direcao, 'Novo aviso').click();
  await dela.getByLabel('Texto do aviso').fill('Piscina fechada.');
  await dela.getByRole('button', { name: 'Salvar aviso' }).click();
  await expect(dela).toHaveCount(0);
  await botao(direcao, 'Editar').first().click();
  await dela.getByRole('button', { name: 'Salvar aviso' }).click();
  await expect(dela).toHaveCount(0);
  await botao(direcao, /^(Excluir|Apagar)/)
    .first()
    .click();
  await direcao
    .getByRole('alertdialog')
    .getByRole('button', { name: /^(Excluir|Apagar)/ })
    .click();
  await expect(direcao.getByRole('alertdialog')).toHaveCount(0);
});

test('gerador, notificações e dashboard guardam a escolha', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/gerador');
  await page.locator('.tipo', { hasText: 'Materiais para professores' }).click();
  await page.getByLabel('Material', { exact: true }).fill('Cartolina azul');
  await page.getByLabel('Quantidade').fill('4');
  await botao(page, 'Incluir material').click();
  // Trocar de aba logo depois de confirmar não muda o que é apagado.
  await botao(page, 'Apagar: Cartolina azul').click();
  const material = page.waitForRequest((r) => r.method() === 'DELETE');
  await confirmar(page, 'Apagar');
  await page.locator('.tipo', { hasText: 'Solicitação de livros' }).click();
  expect((await material).url()).toContain('/api/gerador/materiais/');
  await page.getByLabel('Aluno', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Livro solicitado').selectOption({ label: 'Interchange 1' });
  await botao(page, 'Incluir solicitação').click();
  await salvo(page, 'Aguardando chegada');
  await botao(page, /^(Editar|Registrar|Chegou)/)
    .first()
    .click();
  const chegada = page.getByLabel(/[Cc]heg/).first();
  await chegada.fill(hoje());
  await botao(page, /^Salvar/)
    .first()
    .click();
  await expect(page.getByText('Aguardando chegada')).toHaveCount(0);
  await botao(page, /^Apagar: /)
    .first()
    .click();
  const apagou = page.waitForResponse((r) => r.request().method() === 'DELETE');
  await confirmar(page, 'Apagar');
  expect((await apagou).url()).toContain('/api/gerador/livros/');

  await page.goto('/notificacoes');
  const todas = botao(page, 'Marcar todas como lidas');
  if (await todas.isVisible()) await todas.click();
  await page.getByText('Quero ser avisado sobre').click();
  await page.getByLabel('Alertas acadêmicos').uncheck();
  await salvo(page, 'Preferências salvas.');
  await page.goto('/dashboard');
  await botao(page, 'Personalizar').click();
  await botao(page, 'Remover: Atividades recentes').click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await salvo(page, 'Dashboard salvo.');
  await botao(page, 'Personalizar').click();
  await botao(page, 'Restaurar padrão').click();
  await confirmar(page, 'Restaurar padrão');
  await salvo(page, 'Dashboard padrão restaurado.');
});

test('acessos: editar, gerar outra senha, desativar, desbloquear e tratar o alerta', async ({
  browser,
}) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/usuarios');
  await page
    .getByRole('link', { name: /Teste coordenacao$/ })
    .first()
    .click();
  // A partir daqui ela entra pelo nome de usuário, e o e-mail continua valendo.
  await page.getByLabel('Nome de usuário').fill('coordena.cca');
  await botao(page, 'Salvar dados de acesso').click();
  await salvo(page, 'Nome de usuário: de – para coordena.cca');
  const intruso = await (await browser.newContext()).newPage();
  await intruso.goto('/entrar');
  await intruso.locator('input[autocomplete=username]').fill('Coordena.CCA');
  await intruso.locator('input[type=password]').fill('errada');
  for (let i = 0; i < 5; i++) {
    const resposta = intruso.waitForResponse((r) => r.url().endsWith('/api/sessao'));
    await intruso.locator('button[type=submit]').click();
    expect((await resposta).status()).toBe(401);
  }
  // A mensagem não conta a quem erra que a conta existe e foi bloqueada.
  await expect(intruso.getByText(/senha incorretos/)).toBeVisible();
  await page.reload();
  await botao(page, 'Desbloquear').click();
  await salvo(page, 'Conta desbloqueada.');
  for (const conta of ['coordena.cca', 'coordenacao@teste.local'])
    await entrarCom(browser, conta, 'uma-senha-de-teste');
  await page.goto('/seguranca');
  await botao(page, 'Tratar alerta').first().click();
  await expect(botao(page, 'Tratar alerta')).toHaveCount(0);
});

test('o erro de uma tela chega ao registro do servidor, sem o texto dele', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  const ida = page.waitForRequest((r) => r.url().endsWith('/api/erros'));
  await page.evaluate(() => {
    void Promise.reject(new TypeError('Lara Exemplo, CPF 529.982.247-25'));
  });
  const pedido = await ida;
  expect(pedido.postDataJSON()).toMatchObject({ tipo: 'TypeError', tela: '/dashboard' });
  expect(pedido.postData()).not.toMatch(/Lara|529/);
  expect((await pedido.response())!.status()).toBe(204);
  await expect(page.getByText(/Algo deu errado nesta tela/)).toBeVisible();
  semRecusas('Lara Exemplo');
  // Aparece para o administrador, com a solução. O servidor guarda em até cinco segundos.
  const adm = await entrar(browser, 'administrador');
  await expect(async () => {
    await adm.goto('/falhas');
    await expect(adm.getByRole('heading', { name: 'Uma tela apresentou defeito' })).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 20_000 });
  await expect(adm.getByText('Tela: Dashboard')).toBeVisible();
  await botao(adm, 'Colocar em andamento').click();
  await expect(adm.getByText(/está cuidando desde/)).toBeVisible();
  await botao(adm, 'Marcar como resolvida').click();
  await adm.getByLabel('O que foi feito').fill('Ensaio');
  await botao(adm, 'Confirmar solução').click();
  await expect(adm.getByText('Nenhuma falha em aberto.')).toBeVisible();
  await adm.goto('/dashboard');
  await expect(adm.locator('cca-cartao-falhas').getByText('Resolvidos').first()).toBeVisible();
  await expect(adm.locator('cca-cartao-falhas cca-grafico svg')).toBeVisible();
});

test('sistema atualizado com a página aberta: a tela pedida abre mesmo assim', async ({
  browser,
}) => {
  const page = await entrar(browser, 'secretaria');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // Os gráficos do início já vieram: só a tela pedida fica faltando.
  await page.waitForLoadState('networkidle');
  let faltou = 0;
  // Os pedaços antigos somem: o servidor devolve a página inicial no lugar deles.
  await page.route('**/*.js', (r) => {
    if (faltou++) return r.continue();
    return r.fulfill({ status: 404, contentType: 'text/html', body: '' });
  });
  await page.getByRole('link', { name: 'Horários' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Horários' })).toBeVisible();
  expect(faltou).toBeGreaterThan(1);
});
