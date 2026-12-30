import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test('quem entra começa sempre no dashboard, nunca na página de antes', async ({ page }) => {
  const titulo = page.getByRole('heading', { name: 'Materiais didáticos' });
  // Link direto sem sessão.
  await page.goto('/materiais');
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByRole('button', { name: 'Professor', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  // Com a sessão aberta, atualizar a página não tira ninguém de onde está.
  await page.goto('/materiais');
  await expect(titulo).toBeVisible();
  await page.reload();
  await expect(titulo).toBeVisible();
  // A sessão termina com outra página aberta.
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.sessoes = [];
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.reload();
  await expect(page).toHaveURL(/\/entrar/);
  await page.getByRole('button', { name: 'Direção', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('link de login não desvia para outro site', async ({ page }) => {
  await page.goto('/entrar?voltar=//exemplo.org');
  await page.getByRole('button', { name: 'Direção', exact: true }).click();
  await expect(page).toHaveURL(/:\d+\/dashboard$/);
});

test('valida o formulário e bloqueia a conta após cinco erros', async ({ page }) => {
  await page.goto('/entrar');
  const entrar = page.getByRole('button', { name: 'Entrar', exact: true });
  await entrar.click();
  await expect(page.getByText('Informe seu e-mail ou nome de usuário')).toBeVisible();
  await expect(page.getByLabel('E-mail')).toBeFocused();
  await page.getByLabel('E-mail').fill('professor@demo.example');
  await page.getByLabel('Senha', { exact: true }).fill('errada');
  for (let i = 0; i < 4; i++) {
    await entrar.click();
    await expect(page.getByRole('alert')).toContainText('incorretos');
    await expect(entrar).toBeEnabled();
  }
  await entrar.click();
  await expect(page.getByRole('alert')).toContainText('Conta bloqueada');
});

for (const [cargo, ve, naoVe] of [
  ['Direção', 'Usuários e permissões', null],
  ['Coordenação', 'Planejamento de aulas', 'Funcionários'],
  ['Secretaria', 'Documentos acadêmicos', 'Planejamento de aulas'],
  ['Professor', 'Frequência', 'Relatórios'],
] as const) {
  test(`${cargo}: menu e rotas seguem as permissões`, async ({ page, isMobile }) => {
    await entrarComo(page, cargo);
    if (isMobile) await page.getByRole('button', { name: 'Abrir menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Menu principal' });
    await expect(menu.getByRole('link', { name: ve })).toBeVisible();
    if (naoVe) await expect(menu.getByRole('link', { name: naoVe })).toHaveCount(0);
    // Todo item visível abre uma página própria, sem erro.
    const rotas = await menu
      .getByRole('link')
      .evaluateAll((l) => l.map((a) => a.getAttribute('href')!));
    for (const r of rotas) {
      await page.goto(r);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`${r}$`));
    }
    await page.goto('/usuarios');
    await expect(page.locator('main h1')).toHaveText(
      cargo === 'Direção' ? 'Usuários e permissões' : 'Acesso não permitido',
    );
  });
}

test('tema, idioma e tamanho são de cada usuário', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/conta');
  await page.getByRole('radio', { name: 'English' }).check();
  await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible();
  await page.getByLabel('Dark', { exact: true }).check();
  await page.getByLabel('125%').check();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/escuro/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByLabel('125%')).toBeChecked();
  await semProblemas(page);
  await page.getByRole('button', { name: /Helena Prado/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Teacher' }).click();
  await expect(
    page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), Daniel!$/ }),
  ).toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/escuro/);
});

test('troca de senha valida e passa a valer', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/conta');
  await page.getByLabel('Senha atual').fill('demo-cca-2027');
  await page.getByLabel('Nova senha', { exact: true }).fill('uma-senha-nova');
  await page.getByLabel('Repita a nova senha').fill('outra');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.getByText('Repita a mesma senha')).toBeVisible();
  await page.getByLabel('Repita a nova senha').fill('uma-senha-nova');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.getByText('Senha trocada.')).toBeVisible();
  await expect(page.getByLabel('Senha atual')).toHaveValue('');
});

test('menu funciona por teclado', async ({ page, isMobile }) => {
  await entrarComo(page, 'Direção');
  const larga = page.viewportSize()!.width >= 1200;
  if (larga) {
    await page.getByRole('button', { name: 'Recolher menu' }).press('Enter');
    await expect(page.getByRole('button', { name: 'Expandir menu' })).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('link', { name: 'Alunos' })).toBeVisible();
  } else {
    await page.getByRole('button', { name: 'Abrir menu' }).press('Enter');
    const gaveta = page.getByRole('dialog', { name: 'Menu principal' });
    await expect(gaveta).toBeVisible();
    await expect(gaveta.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(gaveta).toHaveCount(0);
    expect(typeof isMobile).toBe('boolean');
  }
});

test('com um menu do topo aberto, a tela rola e o menu fecha', async ({ page, isMobile }) => {
  await entrarComo(page, 'Direção');
  const main = page.locator('main');
  const rolagem = () => main.evaluate((e) => e.scrollTop);
  await expect
    .poll(() => main.evaluate((e) => e.scrollHeight - e.clientHeight))
    .toBeGreaterThan(400);
  const toque = isMobile ? await page.context().newCDPSession(page) : undefined;
  const { width, height } = page.viewportSize()!;
  const rolar = async () => {
    if (!toque) {
      await page.mouse.move(width / 2, height * 0.7);
      return page.mouse.wheel(0, 300);
    }
    const x = 60;
    await toque.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y: height * 0.8 }],
    });
    for (let y = height * 0.8 - 20; y > height * 0.4; y -= 20)
      await toque.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await toque.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  for (const nome of [/Helena Prado/, 'Idioma', /^Notificações/]) {
    await main.evaluate((e) => e.scrollTo(0, 0));
    await page.locator('header').getByRole('button', { name: nome }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await rolar();
    await expect.poll(rolagem).toBeGreaterThan(50);
    await expect(page.getByRole('menu')).toHaveCount(0);
  }
  // Tocar fora também fecha.
  await page
    .locator('header')
    .getByRole('button', { name: /Helena Prado/ })
    .click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.getByRole('heading', { level: 1 }).click({ position: { x: 5, y: 5 }, force: true });
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('busca do topo respeita o cargo e abre o registro', async ({ page, isMobile }) => {
  await entrarComo(page, 'Professor');
  if (isMobile) await page.getByRole('button', { name: 'Abrir a busca geral' }).click();
  const busca = page.getByRole('combobox', { name: 'Busca geral' });
  await busca.fill('colombia');
  await expect(page.getByRole('option', { name: /Colômbia/ })).toBeVisible();
  await semProblemas(page);
  // Aluno de turma de outra pessoa não aparece.
  await busca.fill('Daniela Freitas');
  await expect(page.getByRole('option')).toHaveText(/Nada encontrado/);
  await busca.fill('gabriela');
  await page.getByRole('option', { name: /Gabriela Souto/ }).click();
  await expect(page.getByRole('heading', { name: 'Gabriela Souto' })).toBeVisible();
  await expect(page).toHaveURL(/\/alunos\/\d+$/);
});

const PAGINAS = [
  ['/dashboard', 'Matrículas por idioma'],
  ['/alunos/em-risco', 'Quando cada alerta aparece'],
  ['/calendario', 'Toda a escola'],
  ['/calendario?visao=semana', 'Toda a escola'],
  ['/calendario/novo', 'Para quem é'],
  ['/aniversariantes', 'Turma ou setor'],
  ['/mural', 'Colômbia'],
  ['/materiais', 'Passages 2'],
  ['/materiais/1', 'Total completo'],
  ['/materiais/novo', 'Dados do livro'],
  ['/conta', 'Tamanho do texto'],
  ['/planejamento', 'Planejamentos pendentes'],
  ['/planejamento/1/2027-03-10', 'Planejamento da aula'],
  ['/frequencia', 'Correções para aprovar'],
  ['/frequencia/reposicoes', 'Faltas a repor'],
  ['/avaliacoes', 'Notas faltando'],
  ['/avaliacoes/1', 'Resultados da turma'],
  ['/avaliacoes/ano-letivo', 'Datas do ano'],
  ['/avaliacoes/1/1', 'Avaliações desta prova'],
  ['/avaliacoes/3/boletim/3', 'Média parcial'],
  ['/frequencia/3', 'Aulas dadas'],
  ['/turmas', 'Turmas'],
  ['/turmas/1', 'Colômbia'],
  ['/turmas/1/editar', 'Colômbia'],
  ['/horarios', 'Horários'],
  ['/alunos', 'CCA0001'],
  ['/alunos/1', 'Cadastro criado'],
  ['/alunos/2/editar', 'Paula Sales'],
  ['/alunos/responsaveis/1', 'Bruno Sales'],
  ['/alunos/importacao', 'Baixar planilha modelo'],
  ['/professores/1', 'Segunda-feira'],
  ['/professores/1/editar', 'Disponibilidade'],
  ['/funcionarios/novo', 'Trabalho na escola'],
  ['/documentos', 'Nenhum documento emitido ainda.'],
  ['/documentos/novo', 'Ana Clara Moura'],
  ['/documentos/novo?aluno=2', 'Prévia, sem número'],
  ['/usuarios', 'Helena Prado'],
  ['/usuarios/novo', 'Pessoa'],
  ['/usuarios/1', 'E-mail e cargo'],
  ['/usuarios/permissoes/PROFESSOR', 'Fazer a chamada'],
  ['/configuracoes', 'Regras e alertas'],
  ['/configuracoes/instituicao', 'Responsável legal'],
  ['/configuracoes/documentos', 'Como fica'],
  ['/configuracoes/regras', 'Frequência mínima'],
  ['/configuracoes/idiomas', 'Espanhol'],
  ['/configuracoes/seguranca', 'Tempo sem uso'],
  ['/seguranca/backups', 'Último backup concluído'],
  ['/seguranca/lgpd', 'Nenhum pedido registrado.'],
  ['/seguranca/lgpd/novo', 'O que a pessoa pediu'],
  ['/seguranca', 'Nenhum alerta para tratar.'],
  ['/seguranca/auditoria', 'Ainda não há nada aqui.'],
  ['/seguranca/acessos', 'E-mail sem cadastro'],
  ['/seguranca/sessoes', 'Marcos Teles'],
  ['/nada', 'não encontrada'],
];
for (const tema of ['claro', 'escuro']) {
  test(`acessibilidade do login, tema ${tema}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema === 'escuro' ? 'dark' : 'light' });
    await page.goto('/entrar');
    await expect(page.getByRole('heading', { name: 'Entrar para testar' })).toBeVisible();
    await semProblemas(page);
  });
  // Em partes, para os testes rodarem ao mesmo tempo.
  for (let parte = 0; parte < PAGINAS.length; parte += 4)
    test(`acessibilidade das páginas, tema ${tema}, parte ${parte / 4 + 1}`, async ({ page }) => {
      await entrarComo(page, 'Direção');
      if (tema === 'escuro') await page.getByRole('button', { name: 'Usar tema escuro' }).click();
      for (const [rota, texto] of PAGINAS.slice(parte, parte + 4)) {
        await page.goto(rota);
        // Só o que aparece: opções de filtro fechado têm o mesmo texto e ficam escondidas.
        const visivel = page.locator('main').getByText(texto).filter({ visible: true });
        await expect(visivel.first()).toBeVisible();
        await semProblemas(page);
      }
    });
}
