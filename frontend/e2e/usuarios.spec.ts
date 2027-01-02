import { expect, Page, test } from '@playwright/test';
import { comSenha, entrarComo, semProblemas, SAUDACAO } from './apoio';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});
const sair = async (page: Page) => {
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.sessao = null;
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/entrar');
};
const entrar = async (page: Page, email: string, senha: string) => {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
};

test('novo acesso: senha provisória, troca obrigatória e entrada', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/usuarios');
  await page.getByRole('link', { name: 'Novo acesso' }).click();
  await page.getByRole('button', { name: 'Criar acesso' }).click();
  await expect(page.getByText('Preencha este campo.').first()).toBeVisible();
  await page.getByLabel('Pessoa').selectOption({ index: 1 });
  await page.getByLabel('E-mail').fill('direcao@demo.example');
  await page.getByLabel('Cargo').selectOption('Direção');
  await expect(page.getByText(/O cargo Direção vê e altera tudo/)).toBeVisible();
  await page.getByLabel('Cargo').selectOption('Secretaria');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Criar acesso' }).click();
  await comSenha(page, 'Criar acesso', 'errada');
  await expect(page.getByText('A senha atual está incorreta.')).toBeVisible();
  await semProblemas(page);
  await comSenha(page, 'Criar acesso');
  await expect(page.getByText('Este e-mail já é usado em outro acesso.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByLabel('E-mail').fill('nova@demo.example');
  await page.getByRole('button', { name: 'Criar acesso' }).click();
  await comSenha(page, 'Criar acesso');

  const senha = await page.getByRole('dialog').locator('code').innerText();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Já anotei' }).click();
  await expect(page.getByText('Senha provisória').first()).toBeVisible();
  await expect(page.getByText(senha)).toHaveCount(0);

  await sair(page);
  await entrar(page, 'nova@demo.example', senha);
  await expect(page.getByRole('heading', { name: 'Crie uma nova senha' })).toBeVisible();
  await semProblemas(page);
  // Nem pelo endereço a pessoa passa sem trocar.
  await page.goto('/alunos');
  await expect(page).toHaveURL(/trocar-senha/);
  await page.getByLabel('Senha atual').fill(senha);
  await page.getByLabel('Nova senha', { exact: true }).fill('curta');
  await page.getByLabel('Repita a nova senha').fill('curta');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.getByText('Use pelo menos 12 caracteres.').first()).toBeVisible();
  await page.getByLabel('Nova senha', { exact: true }).fill('uma senha bem longa');
  await page.getByLabel('Repita a nova senha').fill('uma senha bem longa');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  // Conta nova: o tutorial vem logo depois da troca de senha.
  await page.getByRole('button', { name: 'Pular tutorial' }).click();
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
});

test('conta bloqueada é desbloqueada, e o acesso pode ser desativado', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('heading', { name: 'Entrar para testar' })).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await entrar(page, 'professor@demo.example', 'errada');
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
    await expect(page.getByText(/E-mail, usuário ou senha incorretos/)).toBeVisible();
  }
  await entrar(page, 'professor@demo.example', 'errada');
  await expect(page.getByText(/Conta bloqueada por 15 minutos/)).toBeVisible();

  await entrarComoSemLimpar(page, 'Direção');
  await page.goto('/usuarios/1');
  await expect(page.getByText('Bloqueado', { exact: true })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Desbloquear' }).click();
  await expect(page.getByText('Conta desbloqueada.')).toBeVisible();
  await page.getByRole('button', { name: 'Desativar acesso' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Desativar acesso' }).click();
  await expect(page.getByRole('button', { name: 'Reativar acesso' })).toBeVisible();
  await sair(page);
  await entrar(page, 'professor@demo.example', 'demo-cca-2027');
  await expect(page.getByText('Seu acesso está desativado. Fale com a direção.')).toBeVisible();
});
const entrarComoSemLimpar = async (page: Page, cargo: string) => {
  await page.goto('/entrar');
  await page.getByRole('button', { name: cargo, exact: true }).click();
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
};

test('o próprio acesso não se desativa', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/usuarios/4');
  await expect(page.getByText(/Este é o seu acesso/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Desativar acesso' })).toHaveCount(0);
  await expect(page.getByLabel('Cargo')).toBeDisabled();
});

test('permissões: dependências, salvar e efeito para o cargo', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/usuarios/permissoes');
  await expect(page.getByRole('link', { name: 'Coordenação', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const publicar = page.getByRole('checkbox', { name: 'Publicar comunicados' });
  const ler = page.getByRole('checkbox', { name: 'Ler comunicados' });
  await expect(publicar).not.toBeChecked();
  await publicar.check();
  await ler.uncheck();
  await expect(publicar).toBeDisabled();
  await expect(publicar).not.toBeChecked();
  await ler.check();
  await publicar.check();
  await page.getByRole('radio', { name: /Só as próprias turmas/ }).check();
  await expect(page.getByRole('checkbox', { name: /Reabrir notas/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Voltar ao padrão' }).click();
  await expect(page.getByRole('checkbox', { name: /Reabrir notas/ })).toBeChecked();
  await publicar.check();

  // Trocar de cargo sem salvar pergunta antes.
  await page.getByRole('link', { name: 'Secretaria' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(publicar).toBeChecked();
  await page.getByRole('button', { name: 'Salvar permissões' }).click();
  await expect(page.getByText('Permissões salvas.')).toBeVisible();
  await expect(page.getByText('de não para sim')).toBeVisible();
  await semProblemas(page);

  await entrarDeNovo(page, 'Coordenação');
  await page.goto('/comunicados');
  await expect(page.getByRole('link', { name: 'Novo comunicado' })).toBeVisible();
  await page.goto('/usuarios');
  await expect(page).toHaveURL(/sem-permissao/);
});
const entrarDeNovo = async (page: Page, cargo: string) => {
  await sair(page);
  await page.getByRole('button', { name: cargo, exact: true }).click();
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
};

test('coordenação que dá aula: a direção dá o cargo, e ela vê a escola e as próprias aulas', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  // Quem não tem ficha de professor não recebe este cargo.
  await page.goto('/usuarios/5');
  await page.getByLabel('Cargo').selectOption('Coordenador/Professor');
  await page.getByRole('button', { name: 'Salvar dados de acesso' }).click();
  await comSenha(page, 'Mudar o cargo');
  await expect(page.getByText('Este cargo exige cadastro em Professores.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // A tela pergunta antes de sair com o cargo sem salvar.
  await page.getByLabel('Cargo').selectOption('Coordenação');
  await page.goto('/usuarios/1');
  await page.getByLabel('Cargo').selectOption('Coordenador/Professor');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar dados de acesso' }).click();
  await comSenha(page, 'Mudar o cargo');
  await expect(page.getByText('Cargo de acesso mudou para Coordenador/Professor')).toBeVisible();
  await page.goto('/usuarios/permissoes/COORDENACAO_PROFESSOR');
  await expect(page.getByText('Só nas turmas em que a pessoa dá aula').first()).toBeVisible();
  await semProblemas(page);

  await sair(page);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Coordenador/Professor', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sua próxima aula' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sua Conversation Club' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: 'Abrir aula' }).click();
  await expect(page.getByRole('button', { name: 'Salvar aula' })).toBeVisible();
  await page.goto('/turmas');
  await expect(page.getByRole('link', { name: /Itália/ }).first()).toBeVisible();
});

test('nome de usuário: a pessoa entra com ele, com ou sem e-mail', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/usuarios/5');
  const usuario = page.getByLabel('Nome de usuário');
  const salvar = page.getByRole('button', { name: 'Salvar dados de acesso' });
  await usuario.fill('com espaço');
  await salvar.click();
  await expect(page.getByText(/Use de 4 a 30 letras/)).toBeVisible();
  await usuario.fill('');
  await page.getByLabel('E-mail').fill('');
  await salvar.click();
  await expect(page.getByText('Preencha o e-mail ou o nome de usuário.')).toBeVisible();
  await semProblemas(page);
  await usuario.fill('ccapainelrecep');
  await salvar.click();
  await expect(page.getByText(/nome de usuário já é usado/)).toBeVisible();
  await usuario.fill('coordena.cca');
  await salvar.click();
  await expect(page.getByText('Nome de usuário: de – para coordena.cca')).toBeVisible();
  await semProblemas(page);
  await page.goto('/usuarios');
  // No tablet, a lista guarda esta coluna para a ficha.
  await expect(page.getByText('coordena.cca').first()).toBeAttached();

  await sair(page);
  await entrar(page, 'Coordena.CCA', 'demo-cca-2027');
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
  await page.goto('/conta');
  await expect(page.getByText('coordena.cca').first()).toBeVisible();
});

test('administrador: a direção dá o cargo, e ele abre tudo', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/usuarios/5');
  await page.getByLabel('Nome de usuário').fill('adm.cca');
  await page.getByLabel('Cargo').selectOption('Administrador');
  await page.getByRole('button', { name: 'Salvar dados de acesso' }).click();
  await expect(page.getByText(/O cargo Administrador vê e altera tudo/)).toBeVisible();
  await comSenha(page, 'Dar acesso total');
  await expect(page.getByText('Cargo de acesso mudou para Administrador')).toBeVisible();
  // Dali em diante, só outro administrador mexe nesta conta.
  await expect(page.getByText(/Só outro administrador muda os dados/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gerar nova senha' })).toHaveCount(0);
  await expect(page.getByLabel('Nome de usuário')).toBeDisabled();
  await semProblemas(page);
  await sair(page);
  await entrar(page, 'adm.cca', 'demo-cca-2027');
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
  await semProblemas(page);
  for (const tela of [
    'usuarios',
    'seguranca',
    'seguranca/backups',
    'configuracoes',
    'frequencia/1',
    'gerador',
  ]) {
    await page.goto('/' + tela);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(tela));
  }
});
