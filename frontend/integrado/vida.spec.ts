import { expect, Page, test } from '@playwright/test';
import { codigoDe, passoDe } from '../src/mock/totp';
import { entrar, hoje, semRecusas } from './apoio';

/** O que a escola faz ao longo do ano, depois dos cadastros dos outros arquivos. */
test.afterEach(() => semRecusas());

const SENHA = 'uma-senha-de-teste';
const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira'];
const dia = [...DIAS, 'Sexta-feira', 'Sábado'][new Date(`${hoje()}T12:00:00`).getDay()];
const grupo = (page: Page, nome: string) => page.getByRole('group', { name: nome, exact: true });
const confirmar = (page: Page, botao: string) =>
  page.getByRole('alertdialog').getByRole('button', { name: botao }).click();
/** A segunda turma do ensaio: a primeira é Colômbia. */
const peru = 2;

test('evento do calendário: cria, muda, o professor vê, exclui', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto(`/calendario/novo?data=${hoje()}`);
  await page.getByLabel('Tipo de evento').selectOption({ index: 1 });
  await page.getByLabel('Título').fill('Reunião de pais');
  await page.getByLabel('Só algumas turmas').check();
  await page.getByLabel('Colômbia').check();
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.getByRole('heading', { name: 'Reunião de pais' })).toBeVisible();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Título').fill('Encontro de pais');
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.getByRole('heading', { name: 'Encontro de pais' })).toBeVisible();
  const professor = await entrar(browser, 'professor');
  await professor.goto('/calendario');
  const evento = professor.locator('main').getByRole('link', { name: /Encontro de pais/ });
  await expect(evento.first()).toBeVisible();
  await page.getByRole('button', { name: 'Excluir evento' }).click();
  await confirmar(page, 'Excluir evento');
  await expect(page.getByText('Evento excluído.')).toBeVisible();
  await professor.reload();
  await expect(professor.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(evento).toHaveCount(0);
});

test('a direção muda uma permissão e o cargo sente na hora', async ({ browser }) => {
  const coordenacao = await entrar(browser, 'coordenacao');
  await coordenacao.goto('/comunicados');
  const novo = coordenacao.getByRole('link', { name: 'Novo comunicado' });
  await expect(coordenacao.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(novo).toHaveCount(0);
  const page = await entrar(browser, 'direcao');
  await page.goto('/usuarios/permissoes/COORDENACAO');
  const publicar = page.getByRole('checkbox', { name: 'Publicar comunicados' });
  await publicar.check();
  await page.getByRole('button', { name: 'Salvar permissões' }).click();
  await expect(page.getByText('Permissões salvas.')).toBeVisible();
  await coordenacao.reload();
  await expect(novo).toBeVisible();
  await publicar.uncheck();
  await page.getByRole('button', { name: 'Salvar permissões' }).click();
  await expect(page.getByText('de sim para não').first()).toBeVisible();
  await coordenacao.reload();
  await expect(coordenacao.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(novo).toHaveCount(0);
});

test('duas etapas: liga, entra com o código de reserva, desliga', async ({ browser }) => {
  const page = await entrar(browser, 'coordenacao_professor');
  await page.goto('/conta');
  await page.getByRole('button', { name: 'Ligar duas etapas' }).click();
  await page.getByLabel('Confirme sua senha').fill(SENHA);
  await page.getByRole('button', { name: 'Continuar' }).click();
  const segredo = await page.locator('cca-seguranca-conta code').innerText();
  const codigo = codigoDe(segredo.replace(/\s/g, ''), passoDe(Date.now()));
  await page.getByLabel('Código de 6 números').fill(codigo);
  await page.getByRole('button', { name: 'Confirmar código' }).click();
  await expect(page.locator('.reservas li')).toHaveCount(8);
  const reserva = await page.locator('.reservas code').first().innerText();
  await page.getByRole('button', { name: 'Já guardei' }).click();

  const outro = await (await browser.newContext()).newPage();
  await outro.goto('/entrar');
  await outro.locator('input[autocomplete=username]').fill('coordenacao_professor@teste.local');
  await outro.locator('input[type=password]').fill(SENHA);
  await outro.locator('button[type=submit]').click();
  await expect(outro.getByRole('heading', { name: 'Digite o código' })).toBeVisible();
  await outro.getByLabel('Código').fill(reserva);
  await outro.getByRole('button', { name: 'Entrar', exact: true }).click();
  await outro.waitForURL(/dashboard/);
  await page.reload();
  await expect(page.getByText('Códigos de reserva que restam: 7.')).toBeVisible();
  await page.getByRole('button', { name: 'Desligar duas etapas' }).click();
  await page.getByLabel('Confirme sua senha').fill(SENHA);
  await page.getByRole('button', { name: 'Desligar duas etapas' }).click();
  await expect(page.getByRole('button', { name: 'Ligar duas etapas' })).toBeVisible();
});

test('ficha de professor, ausência e substituição', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/professores/novo');
  await page.getByLabel('Nome completo').fill('Nina Exemplo');
  await page.getByLabel('Inglês').check();
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  const horario = grupo(page, 'Horário 1');
  await horario.getByLabel('Dia').selectOption('Sábado');
  await horario.getByLabel('Início').fill('10:00');
  await horario.getByLabel('Fim').fill('12:00');
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await page.getByRole('button', { name: 'Agora não' }).click();
  await expect(page.getByText('10:00–12:00')).toBeVisible();
  await page.getByRole('link', { name: 'Editar dados' }).click();
  await page.getByLabel('Nome completo').fill('Nina Exemplo Dias');
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByRole('heading', { name: 'Nina Exemplo Dias' })).toBeVisible();
  await page.getByRole('button', { name: 'Registrar ausência' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Tipo').selectOption('Atraso');
  await janela.getByLabel('Minutos de atraso').fill('15');
  await janela.getByRole('button', { name: 'Registrar ausência' }).click();
  await expect(page.getByText('(15 min)')).toBeVisible();

  await page.goto('/turmas/1');
  await page.getByRole('button', { name: 'Registrar substituição' }).click();
  await janela.getByLabel('Professor substituto').selectOption('Nina Exemplo Dias');
  await janela.getByLabel('Até').fill(hoje());
  await janela.getByLabel('Motivo').fill('Consulta médica');
  await janela.getByRole('button', { name: 'Registrar substituição' }).click();
  // Ela só atende aos sábados, das 10h às 12h.
  await confirmar(page, 'Autorizar exceção');
  await expect(page.getByText('Substituto hoje')).toBeVisible();
  await page.getByRole('button', { name: 'Remover: Nina Exemplo Dias' }).click();
  await confirmar(page, 'Remover');
  await expect(page.getByText('Nenhuma substituição.')).toBeVisible();
  semRecusas('"conflitos"');
});

test('livro novo com critérios próprios, turma e aluno', async ({ browser }) => {
  const page = await entrar(browser, 'secretaria');
  await page.goto('/materiais/novo');
  await page.getByRole('textbox', { name: 'Livro' }).fill('Curso Curto');
  await page.getByLabel('Coleção').fill('Curso Curto');
  await page.locator('main').getByLabel('Idioma', { exact: true }).selectOption('Inglês');
  await page.getByLabel('Nível CEFR').selectOption('A1');
  await page.getByLabel('Quantidade de unidades').fill('1');
  await page.getByLabel('Unidades por prova').fill('1');
  for (const [n, nome, pontos] of [
    [1, 'Escrita', '60'],
    [2, 'Oral', '40'],
  ] as const) {
    await page.getByRole('button', { name: 'Adicionar critério' }).click();
    await grupo(page, `Critério ${n}`).getByRole('textbox').fill(nome);
    await grupo(page, `Critério ${n}`).getByLabel('Pontos').fill(pontos);
  }
  await grupo(page, 'Critério 1').getByLabel('Mínimo').fill('24');
  await page.getByRole('button', { name: 'Salvar e ativar avaliação' }).click();
  await confirmar(page, 'Salvar e ativar avaliação');
  await expect(page.getByText('Avaliação em uso, versão 1')).toBeVisible();

  await page.goto('/alunos/2');
  await page.getByRole('button', { name: 'Definir idioma' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Idioma').selectOption('Inglês');
  await janela.getByLabel('Livro').selectOption({ label: 'Curso Curto (A1)' });
  await janela.getByRole('button', { name: 'Salvar idioma' }).click();
  await expect(janela).toHaveCount(0);

  await page.goto('/turmas/nova');
  await page.getByLabel('Nome da turma').fill('Peru');
  await page.keyboard.press('Escape');
  await page.locator('main').getByLabel('Idioma', { exact: true }).selectOption('Inglês');
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Curso Curto (A1)' });
  await page.getByLabel('Professor titular').selectOption('Teste professor');
  const h = grupo(page, 'Horário 1');
  await h.getByLabel('Dia').selectOption(dia);
  await h.getByLabel('Início').fill('01:00');
  await h.getByLabel('Fim').fill('02:00');
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByRole('heading', { name: 'Peru' })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/turmas/${peru}$`));
  await page.getByLabel('Aluno para incluir').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Incluir na turma' }).click();
  await expect(page.getByRole('heading', { name: 'Alunos (1)' })).toBeVisible();
});

test('falta justificada, reposição e presença', async ({ browser }) => {
  const page = await entrar(browser, 'professor');
  await page.goto(`/frequencia/${peru}/${hoje()}`);
  await grupo(page, 'Planilha Um').getByLabel('Justificado').check();
  await grupo(page, 'Planilha Um').getByLabel('Justificativa').fill('Atestado');
  await page.getByLabel('Conteúdo da aula').fill('Unidade 1');
  await page.getByRole('button', { name: 'Salvar aula' }).click();
  await page.getByRole('link', { name: 'Repor: Planilha Um' }).click();
  await page.getByRole('button', { name: /^Marcar reposição: Planilha Um/ }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Dia').fill(hoje());
  await janela.getByLabel('Início').fill('02:00');
  await janela.getByLabel('Fim').fill('02:30');
  await janela.getByRole('button', { name: 'Salvar reposição' }).click();
  await expect(janela).toHaveCount(0);
  await page.getByRole('button', { name: /^Confirmar: Planilha Um/ }).click();
  await janela.getByRole('radio', { name: /^Veio/ }).check();
  await janela.getByLabel('O que foi feito (opcional)').fill('Diálogos');
  await janela.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Feito: Diálogos')).toBeVisible();
});

test('recuperação, critério dividido e observação do boletim', async ({ browser }) => {
  const coordenacao = await entrar(browser, 'coordenacao');
  await coordenacao.goto(`/avaliacoes/${peru}/1`);
  await coordenacao.getByRole('button', { name: 'Acrescentar avaliação' }).click();
  const outra = coordenacao.getByRole('dialog');
  await outra.getByLabel('Critério').selectOption('Oral');
  await outra.getByLabel('Nome da avaliação').fill('Oral, parte 2');
  await outra.getByLabel('Nota máxima').fill('10');
  await outra.getByLabel('Peso').fill('1');
  await outra.getByRole('button', { name: 'Salvar avaliação' }).click();
  await expect(outra).toHaveCount(0);
  await coordenacao.getByRole('button', { name: 'Excluir avaliação: Oral, parte 2' }).click();
  await confirmar(coordenacao, 'Excluir avaliação');

  const page = await entrar(browser, 'professor');
  await page.goto(`/avaliacoes/${peru}/1`);
  const linha = grupo(page, 'Planilha Um');
  await expect(linha.getByRole('textbox')).toHaveCount(2);
  await linha.getByRole('textbox').nth(0).fill('20');
  await linha.getByRole('textbox').nth(1).fill('35');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(linha).toContainText('Em recuperação');
  await linha.getByRole('button', { name: /^Lançar recuperação/ }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Nota da recuperação').fill('45');
  await janela.getByRole('button', { name: 'Salvar recuperação' }).click();
  await expect(linha).toContainText('Atingiu a média');
  await page.goto(`/avaliacoes/${peru}/boletim/2`);
  await page.getByLabel('Observação', { exact: true }).fill('Boa evolução.');
  await page.getByRole('button', { name: 'Acrescentar observação' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Boa evolução.' })).toBeVisible();
});

test('fechamento do livro passa pelos três cargos', async ({ browser }) => {
  for (const [cargo, acao, feito] of [
    ['professor', 'Finalizar notas', 'Notas finalizadas.'],
    ['coordenacao', 'Concluir revisão', 'Revisão concluída.'],
    ['direcao', 'Confirmar resultado', 'Resultado confirmado.'],
  ] as const) {
    const page = await entrar(browser, cargo);
    await page.goto(`/avaliacoes/${peru}`);
    const fechamento = page.getByRole('region', { name: 'Fechamento do livro' });
    await fechamento.getByRole('button', { name: acao }).click();
    await confirmar(page, acao);
    await expect(page.getByText(feito)).toBeVisible();
    if (cargo !== 'direcao') continue;
    await page.goto('/alunos/2');
    await expect(page.getByText(/Aprovado em Curso Curto/).first()).toBeVisible();
  }
});

test('forma de pontuar, pontos da turma e aviso na TV', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/champions');
  await page.getByRole('button', { name: 'Nova forma de pontuar' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Nome').fill('Gincana');
  await janela.getByLabel('Pontos por aluno').fill('15');
  await janela.getByRole('button', { name: 'Salvar forma de pontuar' }).click();
  await expect(janela).toHaveCount(0);
  const professor = await entrar(browser, 'professor');
  await professor.goto('/champions');
  await professor.getByRole('link', { name: 'Lançar pontos' }).click();
  await professor.getByRole('button', { name: /Colômbia/ }).click();
  const gincana = professor.getByRole('group', { name: /Gincana/ });
  await gincana.getByRole('button', { name: 'Lara Exemplo' }).click();
  await professor.getByRole('button', { name: 'Salvar pontos' }).click();
  await expect(professor.getByText('Pontos salvos.')).toBeVisible();
  await page.goto('/paineis');
  await page.getByLabel('Segundos em cada tela').fill('30');
  await page.getByRole('button', { name: 'Salvar o que aparece' }).click();
  await expect(page.getByText('Os painéis mudam em até um minuto.')).toBeVisible();
  await page.getByRole('button', { name: 'Novo aviso' }).click();
  await janela.getByLabel('Texto do aviso').fill('Feira de livros.');
  await janela.getByRole('button', { name: 'Salvar aviso' }).click();
  const tv = await entrar(browser, 'painel');
  await tv.goto('/paineis/tela?painel=avisos');
  await expect(tv.getByText('Feira de livros.')).toBeVisible();
});

test('período de rematrícula, contrato cancelado e autorização de imagem', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  const janela = page.getByRole('dialog');
  await page.goto('/matriculas');
  await page.getByRole('button', { name: 'Abrir rematrícula' }).click();
  await janela.getByLabel('Início').fill(hoje());
  await janela.getByLabel('Fim').fill(`${Number(hoje().slice(0, 4)) + 1}-02-28`);
  await janela.getByRole('button', { name: 'Salvar período' }).click();
  await expect(page.getByText('Período salvo.')).toBeVisible();
  await page.goto('/matriculas/1');
  await page.getByRole('button', { name: 'Cancelar contrato' }).click();
  await janela.getByLabel('Motivo').fill('Mudou de cidade');
  await janela.getByRole('button', { name: 'Cancelar contrato' }).click();
  await expect(page.locator('cca-folha-contrato')).toContainText('CONTRATO CANCELADO');
  await page.goto('/alunos/1');
  await page.getByRole('button', { name: 'Registrar autorização' }).click();
  await page.getByLabel('Quem autoriza').selectOption('Rosa Exemplo');
  await page.getByRole('button', { name: 'Registrar autorização' }).click();
  await expect(page.getByText(/Autorizada por Rosa Exemplo/)).toBeVisible();
  await page.getByRole('button', { name: 'Retirar autorização' }).click();
  await confirmar(page, 'Retirar autorização');
  await expect(page.getByText(/Retirada em/)).toBeVisible();
});

test('desistência, retorno, inativação e anonimização', async ({ browser }) => {
  const page = await entrar(browser, 'direcao');
  await page.goto('/alunos/1');
  await page.getByRole('button', { name: 'Registrar desistência' }).click();
  await confirmar(page, 'Registrar desistência');
  await page.getByRole('button', { name: 'Reativar aluno' }).click();
  await confirmar(page, 'Reativar aluno');
  await expect(page.getByText('Precisa de novo teste de nivelamento')).toBeVisible();

  await page.goto('/alunos/2');
  await page.getByRole('button', { name: 'Inativar' }).click();
  await confirmar(page, 'Inativar');
  await expect(page.getByRole('button', { name: 'Reativar' })).toBeVisible();
  await page.goto('/seguranca/lgpd/novo?aluno=2');
  await page.getByRole('button', { name: 'Registrar pedido' }).click();
  await page.getByRole('button', { name: 'Anonimizar' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel(/ANONIMIZAR/).fill('ANONIMIZAR');
  await janela.getByLabel(/senha/i).fill(SENHA);
  await janela.getByRole('button', { name: 'Anonimizar' }).click();
  await expect(page.getByRole('main')).not.toContainText('Planilha Um');
  await page.goto('/alunos/2');
  await expect(page.getByRole('heading', { name: 'Anonimizado' })).toBeVisible();
});
