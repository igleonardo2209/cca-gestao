import { expect, Page, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import writeXlsxFile from 'write-excel-file/node';
import { comSenha, entrarComo, semProblemas } from './apoio';

const anos = (n: number) => `${new Date().getFullYear() - n}-01-15`;
const confirmar = (page: Page, nome: string) =>
  page.getByRole('alertdialog').getByRole('button', { name: nome }).click();

test('cadastra menor, com responsável novo, e o irmão com o mesmo responsável', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos');
  await page.getByRole('link', { name: 'Novo aluno' }).click();
  const salvar = page.getByRole('button', { name: 'Salvar aluno' });
  await salvar.click();
  await expect(page.getByText('Preencha este campo.')).toHaveCount(2);
  await expect(page.getByLabel('Nome completo')).toBeFocused();

  await page.getByLabel('Nome completo').fill('Lara Exemplo');
  await page.getByLabel('Data de nascimento').fill(anos(10));
  await expect(page.getByText('Menor de idade: informe um responsável')).toBeVisible();
  await page.getByLabel('CPF').pressSequentially('12345678900');
  await expect(page.getByLabel('CPF')).toHaveValue('123.456.789-00');
  await salvar.click();
  await expect(page.getByText('CPF inválido. Confira os números.')).toBeVisible();
  await page.getByLabel('CPF').fill('');
  await salvar.click();
  await expect(page.getByText('precisa de responsável principal com telefone')).toBeVisible();

  await page.getByRole('button', { name: 'Adicionar responsável novo' }).click();
  const resp = page.getByRole('group', { name: 'Responsável 1' });
  await expect(resp.getByLabel('Nome completo')).toBeFocused();
  await resp.getByLabel('Nome completo').fill('Rosa Exemplo');
  await resp.getByLabel('Telefone').pressSequentially('11900001234');
  await expect(resp.getByLabel('Telefone')).toHaveValue('(11) 90000-1234');
  await resp.getByLabel('Parentesco').selectOption('Mãe');
  await expect(resp.getByLabel('Responsável principal')).toBeChecked();
  await semProblemas(page);
  await salvar.click();
  await expect(page.getByRole('heading', { name: 'Lara Exemplo' })).toBeVisible();
  await expect(page.locator('main').getByText('CCA0025').first()).toBeVisible();

  await page.goto('/alunos/novo');
  await page.getByLabel('Nome completo').fill('Caio Exemplo');
  await page.getByLabel('Data de nascimento').fill(anos(8));
  await page.getByLabel('Procurar responsável já cadastrado').pressSequentially('rosa ex');
  await page.getByRole('option', { name: /Rosa Exemplo.*Lara Exemplo/ }).click();
  await page
    .getByRole('group', { name: 'Responsável 1' })
    .getByLabel('Parentesco')
    .selectOption('Mãe');
  await salvar.click();
  await page.getByRole('link', { name: 'Editar: Rosa Exemplo' }).click();
  await expect(page.locator('main li').getByRole('link')).toHaveText([
    'Lara Exemplo',
    'Caio Exemplo',
  ]);
  await page.getByLabel('Telefone').fill('(11) 90000-9876');
  await page.getByRole('button', { name: 'Salvar responsável' }).click();
  // A busca acha o aluno pelo telefone do responsável, sem pontuação.
  await page.getByRole('link', { name: 'Voltar aos alunos' }).click();
  await expect(page.getByRole('heading', { name: 'Alunos', exact: true })).toBeVisible();
  await page.getByLabel('Buscar').fill('11900009876');
  await expect(page.locator('cca-cartao-aluno')).toHaveCount(2);
});

test('desistência, retorno e novo nivelamento', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/alunos/1');
  await page.getByRole('button', { name: 'Registrar desistência' }).click();
  await confirmar(page, 'Registrar desistência');
  await expect(page.getByText('Interrompido', { exact: true })).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Definir idioma' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Reativar aluno' }).click();
  await confirmar(page, 'Reativar aluno');
  await expect(page.getByText('Precisa de novo teste de nivelamento')).toBeVisible();

  await page.getByRole('button', { name: 'Retomar: Inglês' }).click();
  const janela = page.getByRole('dialog');
  await expect(janela.getByText('o teste de nivelamento é obrigatório')).toBeVisible();
  await janela.getByRole('button', { name: 'Salvar idioma' }).click();
  await expect(janela.getByText('Preencha este campo.').first()).toBeVisible();
  await janela.getByLabel('Nível identificado').selectOption('B2');
  await expect(janela.getByLabel('Livro')).toHaveValue(/5/);
  await janela.getByLabel('Resultado').fill('82%');
  await janela.getByLabel('Responsável pelo teste').fill('Marcos Teles');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar idioma' }).click();
  await expect(janela).toHaveCount(0);
  await expect(page.getByText('Teste de nivelamento de Inglês: B2')).toBeVisible();
  await expect(page.getByText('Inglês: começou no livro Passages 1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retomar: Espanhol' })).toBeVisible();
  await page.reload();
  await expect(page.locator('main').getByText('CCA0001').first()).toBeVisible();
  await expect(page.getByText('Voltou à escola')).toBeVisible();
});

test('começa um segundo idioma sem teste', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos/2');
  await page.getByRole('button', { name: 'Definir idioma' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Idioma').selectOption('Espanhol');
  await janela.getByLabel('Livro').selectOption('Espacio Joven A1 (A1)');
  await janela.getByRole('button', { name: 'Salvar idioma' }).click();
  await expect(page.getByRole('button', { name: 'Interromper: Espanhol' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Interromper: Inglês' })).toBeVisible();
});

test('importa planilha: modelo, conferência, erros e resultado', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos/importacao');
  const [baixado] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar planilha modelo' }).click(),
  ]);
  const enviar = (buffer: Buffer) =>
    page.getByLabel('Planilha preenchida').setInputFiles({
      name: 'alunos.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer,
    });
  // O próprio modelo precisa ser aceito.
  await enviar(readFileSync(await baixado.path()));
  await expect(page.getByText('Prontos para importar: 1 de 1.')).toBeVisible();

  await enviar(Buffer.from('isto não é planilha'));
  await expect(page.getByText('Não foi possível ler o arquivo.')).toBeVisible();

  const t = (value: string) => ({ value, type: String });
  const data = (value: Date) => ({ value, type: Date, format: 'dd/mm/yyyy' });
  await enviar(
    await writeXlsxFile([
      [t('Nome completo'), t('Data de nascimento'), t('CPF')],
      [t('Planilha Um'), data(new Date('1990-05-31T00:00:00Z')), null],
      [t('Planilha Dois'), t('31/02/1990'), null],
      [t('Planilha Um'), t('31/05/1990'), null],
      [t('Planilha Menor'), t(`15/01/${new Date().getFullYear() - 9}`), null],
    ]).toBuffer(),
  );
  await expect(page.getByText('Prontos para importar: 1 de 4.')).toBeVisible();
  const linhas = page.locator('tbody tr');
  await expect(linhas.nth(0)).toContainText('31/05/1990');
  await expect(linhas.nth(1)).toContainText('Data de nascimento inválida.');
  await expect(linhas.nth(2)).toContainText('Repetido na planilha.');
  await expect(linhas.nth(3)).toContainText('Menor de idade sem responsável');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Importar alunos (1)' }).click();
  await expect(page.getByText('Alunos importados: 1')).toBeVisible();
  await expect(page.getByText('Linhas não importadas: 3.')).toBeVisible();
  await page.goto('/alunos');
  await page.getByLabel('Buscar').fill('planilha');
  await expect(page.locator('cca-cartao-aluno')).toHaveCount(1);
});

test('professor: cadastro com horários e registro de atraso', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/professores/novo');
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByText('Marque pelo menos um idioma.')).toBeVisible();
  await page.getByLabel('Nome completo').fill('Nina Exemplo');
  await page.getByLabel('Espanhol').check();
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  const horario = page.getByRole('group', { name: 'Horário 1' });
  await horario.getByLabel('Dia').selectOption('Sábado');
  await horario.getByLabel('Início').fill('10:00');
  await horario.getByLabel('Fim').fill('09:00');
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByText('Precisa ser depois do início.')).toBeVisible();
  await horario.getByLabel('Fim').fill('12:00');
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByRole('dialog')).toContainText('ainda não entra no sistema');
  await page.getByRole('button', { name: 'Agora não' }).click();
  await expect(page.locator('main').getByText('PROF004').first()).toBeVisible();
  await expect(page.getByText('10:00–12:00')).toBeVisible();

  await page.getByRole('button', { name: 'Registrar ausência' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Tipo').selectOption('Atraso');
  await janela.getByRole('button', { name: 'Registrar ausência' }).click();
  await expect(janela.getByText('De 1 a 600 minutos.')).toBeVisible();
  await janela.getByLabel('Minutos de atraso').fill('15');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Registrar ausência' }).click();
  await expect(page.getByText('(15 min)')).toBeVisible();
  await page.getByRole('button', { name: /^Remover: Atraso/ }).click();
  await confirmar(page, 'Remover');
  await expect(page.getByText('Registro de ausência removido')).toBeVisible();
});

test('depois de cadastrar alguém, o aviso leva a criar o acesso', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/professores/novo');
  await page.getByLabel('Nome completo').fill('Nina Exemplo');
  await page.getByLabel('Espanhol').check();
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  const aviso = page.getByRole('dialog');
  await expect(aviso).toContainText('Nina Exemplo (PROF004)');
  await semProblemas(page);
  await aviso.getByRole('link', { name: 'Criar acesso' }).click();
  await expect(aviso).toHaveCount(0);

  // A pessoa já vem escolhida, com o nome de usuário e o cargo sugeridos.
  await expect(page.getByLabel('Pessoa').locator('option:checked')).toHaveText(/Nina Exemplo/);
  await expect(page.getByLabel('Nome de usuário')).not.toHaveValue('');
  await expect(page.getByLabel('Cargo').locator('option:checked')).toHaveText('Professor');
  await page.getByRole('button', { name: 'Criar acesso' }).click();
  await comSenha(page, 'Criar acesso');
  await expect(page.getByRole('dialog').locator('code')).toBeVisible();
  await page.getByRole('button', { name: 'Já anotei' }).click();

  // Quem já não trabalha na escola não recebe acesso: sem aviso. Mudar um cadastro também não avisa.
  await page.goto('/funcionarios/novo');
  await page.getByLabel('Nome completo').fill('Caio Exemplo');
  await page.getByLabel('Cargo').selectOption('Secretaria');
  await page.getByLabel('Trabalha na escola atualmente').uncheck();
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByRole('heading', { name: 'Caio Exemplo' })).toBeVisible();
  await expect(page.getByText(/Cadastro \w+ salvo\./)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('quem não pode criar o acesso fica sabendo a quem pedir', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/professores/novo');
  await page.getByLabel('Nome completo').fill('Nina Exemplo');
  await page.getByLabel('Espanhol').check();
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  const aviso = page.getByRole('dialog');
  await expect(aviso).toContainText('peça à direção');
  await expect(aviso.getByRole('link')).toHaveCount(0);
  await aviso.getByRole('button', { name: 'Entendi' }).click();
  await expect(page.getByRole('heading', { name: 'Nina Exemplo' })).toBeVisible();
});

test('funcionário: troca de cargo fica no histórico e saída sem salvar avisa', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/funcionarios');
  await page.locator('main').getByRole('link', { name: 'Lívia Rocha' }).click();
  await page.getByRole('link', { name: 'Editar dados' }).click();
  await page.getByLabel('Cargo').selectOption('Coordenação');
  await page.getByRole('link', { name: 'Cancelar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByText('Cargo alterado para Coordenação')).toBeVisible();
});

test('coordenação consulta sem editar; professor não vê alunos de outras turmas', async ({
  page,
}) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/alunos/1');
  await expect(page.getByRole('heading', { name: 'Ana Clara Moura' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar dados' })).toHaveCount(0);
  await page.goto('/alunos/1/editar');
  await expect(page.locator('main h1')).toHaveText('Acesso não permitido');
  await page.goto('/professores/1');
  await expect(page.getByRole('button', { name: 'Registrar ausência' })).toBeVisible();

  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('CCA_TUTORIAL_VISTO', '1');
    localStorage.setItem('CCA_EXEMPLOS', '1');
  });
  await entrarComo(page, 'Professor');
  await page.goto('/alunos');
  await expect(page.locator('cca-cartao-aluno')).toHaveCount(9);
  await page.goto('/alunos/5');
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await page.goto('/alunos/responsaveis');
  await expect(page.locator('main h1')).toHaveText('Acesso não permitido');
});

test('alunos em cartões: filtros, páginas, lista e ficha com um painel por idioma', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  await page.goto('/alunos');
  const cartoes = page.locator('cca-cartao-aluno');
  await expect(page.getByText('Resultados: 24')).toBeVisible();
  await expect(cartoes).toHaveCount(20);
  await page.getByRole('button', { name: 'Próxima página' }).click();
  await expect(cartoes).toHaveCount(4);
  await page.getByLabel('Situação').selectOption('Inativo');
  await expect(cartoes.first()).toContainText('Inativo');
  await expect(cartoes.filter({ hasText: 'Ativo' }).filter({ hasNotText: 'Inativo' })).toHaveCount(
    0,
  );
  await page.getByLabel('Situação').selectOption('Todas');
  await page.getByLabel('Buscar').fill('ana clara');
  await expect(cartoes).toHaveCount(1);
  await expect(cartoes).toContainText('Espacio Joven A1 Espanhol');
  await expect(cartoes).toContainText('(11) 90000-0001');
  await semProblemas(page);
  // A busca continua ao trocar a forma de ver.
  await page.getByRole('button', { name: 'Lista' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Cartões' }).click();
  await cartoes.getByRole('link').click();
  await expect(page.locator('.percurso')).toHaveCount(2);
  await expect(page.locator('.percurso').first()).toContainText(/Média Parcial\s*\d/);
  await semProblemas(page);
});

test('professores e funcionários em cartões: busca pela turma, lista e ficha', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/professores');
  const cartoes = page.locator('cca-cartao-colaborador');
  await expect(cartoes).toHaveCount(3);
  await semProblemas(page);
  await page.getByLabel('Buscar').fill('peru');
  await expect(cartoes).toHaveCount(1);
  await expect(cartoes).toContainText('Renata Vilar');
  await expect(cartoes).toContainText('Espanhol');
  await expect(cartoes).toContainText('(11) 90000-0902');
  await page.getByRole('button', { name: 'Lista' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Abrir ficha: Renata Vilar' })).toBeVisible();
  await page.getByRole('button', { name: 'Cartões' }).click();
  // Cada turma é um botão que abre o perfil dela; o resto do cartão abre a ficha.
  await cartoes.getByRole('link', { name: 'Peru' }).click();
  await expect(page).toHaveURL(/turmas\/\d+$/);
  await expect(page.getByRole('heading', { name: /Peru/, level: 1 })).toBeVisible();
  await page.goBack();
  await page.getByLabel('Buscar').fill('peru');
  await cartoes.getByText('Espanhol').click({ force: true });
  await expect(page).toHaveURL(/professores\/\d+$/);
  await expect(page.locator('main').getByRole('link', { name: 'Peru' })).toBeVisible();
  await expect(page.locator('.perfil')).toContainText('Idiomas que leciona');
  await semProblemas(page);

  await page.goto('/funcionarios');
  await expect(cartoes).toHaveCount(3);
  await expect(cartoes.filter({ hasText: 'Lívia Rocha' })).toContainText(
    'Secretaria · Atendimento',
  );
  await semProblemas(page);
});

test('observações do professor: escrever, editar, excluir, e a secretaria só lê', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/alunos/1');
  const secao = page.getByRole('region', { name: 'Observações do professor' });
  await expect(secao.getByRole('listitem')).toHaveCount(2);
  await secao.getByRole('button', { name: 'Escrever observação' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByRole('button', { name: 'Salvar observação' }).click();
  await expect(janela.getByText('Preencha este campo.')).toBeVisible();
  await janela.getByLabel('Observação').fill('Pediu ajuda com o past simple.');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar observação' }).click();
  await expect(janela).toHaveCount(0);
  const nova = secao.getByRole('listitem').first();
  await expect(nova).toContainText('Pediu ajuda com o past simple.');
  await expect(nova).toContainText('Daniel Nunes');
  await nova.getByRole('button', { name: /^Editar observação/ }).click();
  await janela.getByLabel('Observação').fill('Já domina o past simple.');
  await janela.getByRole('button', { name: 'Salvar observação' }).click();
  await expect(nova).toContainText('Já domina o past simple.');
  await expect(nova).toContainText('editada em');
  await semProblemas(page);
  await nova.getByRole('button', { name: /^Excluir observação/ }).click();
  await confirmar(page, 'Excluir observação');
  await expect(secao.getByRole('listitem')).toHaveCount(2);

  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('CCA_TUTORIAL_VISTO', '1');
    localStorage.setItem('CCA_EXEMPLOS', '1');
  });
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos/1');
  await expect(secao.getByRole('listitem')).toHaveCount(2);
  await expect(secao.getByRole('button')).toHaveCount(0);
  await semProblemas(page);
});

test('as buscas mostram só nomes que começam com as letras digitadas', async ({
  page,
  isMobile,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos');
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  const linhas = page.locator('tbody tr');
  const busca = page.getByLabel('Buscar', { exact: true });
  // Há responsável, turma e código que também começam com "c": eles não entram.
  await busca.fill('ca');
  await expect(linhas).toHaveCount(1);
  await expect(linhas).toContainText('Camila Teixeira');
  await busca.fill('souto');
  await expect(linhas).toHaveCount(0);
  // Sem nome que comece assim, a turma e o código ainda acham.
  await busca.fill('colombia');
  await expect(linhas.filter({ hasText: 'Gabriela Souto' })).toHaveCount(1);
  await busca.fill('cca0003');
  await expect(linhas).toHaveCount(1);
  await semProblemas(page);
  if (isMobile) await page.getByRole('button', { name: 'Abrir a busca geral' }).click();
  await page.getByRole('combobox', { name: 'Busca geral' }).fill('ca');
  await expect(page.getByRole('option').locator('strong')).toHaveText(['Camila Teixeira']);
});

test('formandos e formados: na lista de alunos e na de turmas', async ({ page }) => {
  await entrarComo(page, 'Direção');
  // Turma 1 no último livro; um aluno dela já concluiu o curso.
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    const turma = b.turmas.find((t: { id: number }) => t.id === 1);
    turma.livroId = 6;
    const ids = turma.vinculos
      .filter((v: { fim: string | null }) => !v.fim)
      .map((v: { alunoId: number }) => v.alunoId);
    for (const a of b.alunos)
      for (const p of a.percursos) {
        if (p.idioma !== 'Inglês') continue;
        Object.assign(p, { livroId: ids.includes(a.id) ? 6 : 1, situacao: 'EM_CURSO' });
        if (a.nome === 'Gabriela Souto') p.situacao = 'CONCLUIDO';
      }
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/alunos');
  const alunos = page.locator('cca-cartao-aluno');
  await page.getByLabel('Situação').selectOption('Formandos');
  await expect(alunos).toHaveCount(3);
  await expect(alunos.filter({ hasText: 'Passages 2' })).toHaveCount(3);
  await expect(alunos.filter({ hasText: 'Gabriela Souto' })).toHaveCount(0);
  await semProblemas(page);
  // Os dois filtros olham o mesmo idioma: quem se forma em inglês não é formando em espanhol.
  await page.getByLabel('Idioma', { exact: false }).last().selectOption('Espanhol');
  await expect(alunos).toHaveCount(0);
  await page.getByLabel('Idioma', { exact: false }).last().selectOption('Todos');
  await page.getByLabel('Situação').selectOption('Formados');
  await expect(alunos).toHaveCount(1);
  await expect(alunos).toContainText('Gabriela Souto');

  await page.goto('/turmas');
  const turmas = page.locator('cca-cartao-turma');
  await page.getByLabel('Situação').selectOption('Formandas');
  await expect(turmas).toHaveCount(1);
  await expect(turmas).toContainText('Colômbia');
  await semProblemas(page);
  await page.getByLabel('Situação').selectOption('Formadas');
  await expect(turmas).toHaveCount(0);
  await page.getByLabel('Situação').selectOption('Ativas');
  await expect(turmas.first()).toBeVisible();
});
