import { expect, Page, test } from '@playwright/test';
import { codigoDe, passoDe } from '../src/mock/totp';
import { entrarComo, semProblemas, SAUDACAO } from './apoio';

const AGORA = Date.parse('2027-03-10T14:10:00');
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(AGORA));
});
const SENHA = 'demo-cca-2027';
const entrar = async (page: Page, conta: string, senha = SENHA) => {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(`${conta}@demo.example`);
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
};
const sair = (page: Page) =>
  page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.sessao = b.sessaoId = null;
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });

test('duas etapas: ligar, entrar com o código e com a reserva, desligar', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/conta');
  await page.getByRole('button', { name: 'Ligar duas etapas' }).click();
  await page.getByLabel('Confirme sua senha').fill('errada');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Confirme sua senha').fill(SENHA);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible();
  await semProblemas(page);
  const segredo = (await page.locator('cca-seguranca-conta code').innerText()).replace(/\s/g, '');
  // O relógio da página está parado: o código é o daquela hora.
  const hora = await page.evaluate(() => Date.now());
  await page.getByLabel('Código de 6 números').fill('000000');
  await page.getByRole('button', { name: 'Confirmar código' }).click();
  await expect(page.getByText(/Código incorreto/)).toBeVisible();
  await page.getByLabel('Código de 6 números').fill(codigoDe(segredo, passoDe(hora)));
  await page.getByRole('button', { name: 'Confirmar código' }).click();
  await expect(page.locator('.reservas li')).toHaveCount(8);
  const reserva = await page.locator('.reservas code').first().innerText();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Já guardei' }).click();
  await expect(page.getByText('Códigos de reserva que restam: 8.')).toBeVisible();

  await sair(page);
  await page.clock.setFixedTime(new Date(hora + 60_000));
  await entrar(page, 'coordenacao');
  await expect(page.getByRole('heading', { name: 'Digite o código' })).toBeVisible();
  await semProblemas(page);
  await page.getByLabel('Código').fill('123');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText(/Código incorreto/)).toBeVisible();
  await page.getByLabel('Código').fill(codigoDe(segredo, passoDe(hora + 60_000)));
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();

  await sair(page);
  await entrar(page, 'coordenacao');
  await page.getByLabel('Código').fill(reserva);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
  await page.goto('/conta');
  await expect(page.getByText('Códigos de reserva que restam: 7.')).toBeVisible();
  await page.getByRole('button', { name: 'Desligar duas etapas' }).click();
  await page.getByLabel('Confirme sua senha').fill(SENHA);
  await page.getByRole('button', { name: 'Desligar duas etapas' }).click();
  await expect(page.getByRole('button', { name: 'Ligar duas etapas' })).toBeVisible();
});

test('a direção desliga as duas etapas de quem perdeu o celular', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.usuarios.find((u: { colaboradorId: number }) => u.colaboradorId === 5).doisFatores = {
      segredo: 'GEZDGNBVGY3TQOJQ',
      ativo: true,
      reservas: [],
      ultimo: 0,
    };
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/usuarios/5');
  await page.getByRole('button', { name: 'Desligar duas etapas' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Desligar duas etapas' }).click();
  await expect(page.getByText('Duas etapas desligadas.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Desligar duas etapas' })).toHaveCount(0);
});

test('conta bloqueada vira alerta, e a direção trata', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill('professor@demo.example');
  await page.getByLabel('Senha', { exact: true }).fill('errada');
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
  }
  await expect(page.getByText(/Conta bloqueada/)).toBeVisible();
  await entrarComo(page, 'Direção');
  await page.goto('/seguranca');
  await expect(page.getByText('A conta de Daniel Nunes foi bloqueada após 5 erros')).toBeVisible();
  await page.getByRole('button', { name: 'Tratar alerta' }).click();
  await page.getByRole('button', { name: 'Marcar como tratado' }).click();
  await expect(page.getByText('Preencha este campo.')).toBeVisible();
  await semProblemas(page);
  await page.getByLabel('O que foi verificado e feito').fill('Daniel esqueceu a senha.');
  await page.getByRole('button', { name: 'Marcar como tratado' }).click();
  await expect(page.getByText('Nenhum alerta para tratar.')).toBeVisible();
  await page.getByText('Alertas tratados (2)').click();
  await expect(page.getByText('Daniel esqueceu a senha.')).toBeVisible();
  await semProblemas(page);

  await page.getByRole('link', { name: /^Acessos/ }).click();
  await page.getByLabel('Só erros e recusas').check();
  await expect(page.getByText('Senha errada').first()).toBeVisible();
  await expect(page.getByText('Saiu', { exact: true })).toHaveCount(0);
});

test('auditoria mostra o antes e o depois, sem expor o CPF', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/alunos/3/editar');
  await page.getByLabel('Nome', { exact: false }).first().fill('Camila Teixeira Alves');
  await page.getByLabel('CPF').first().fill('529.982.247-25');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Camila Teixeira Alves' })).toBeVisible();
  await page.goto('/seguranca/auditoria');
  await page.getByLabel('Ação').selectOption('Alterou');
  await expect(page.getByText(/de Camila Teixeira para Camila Teixeira Alves/)).toBeVisible();
  await expect(page.getByText(/•••\.•••\.•••-25/)).toBeVisible();
  await expect(page.locator('main')).not.toContainText('529.982');
  await semProblemas(page);
  await page.getByLabel('Módulo').selectOption('Alunos');
  await page.getByLabel('Até').fill('2027-03-09');
  await expect(page.getByText(/Camila Teixeira Alves/)).toHaveCount(0);
  await page.getByLabel('Até').fill('2027-03-10');
  await page.getByRole('link', { name: /Camila Teixeira Alves/ }).click();
  await expect(page).toHaveURL(/alunos\/3$/);
});

test('a direção encerra a sessão de outro aparelho; a própria pessoa também', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/seguranca/sessoes');
  await page.getByRole('button', { name: /Encerrar: Marcos Teles/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Encerrar' }).click();
  await expect(page.getByRole('button', { name: /Encerrar: Marcos Teles/ })).toHaveCount(0);
  await expect(page.getByText('Este aparelho', { exact: true })).toBeVisible();
  await sair(page);
  await entrarComo(page, 'Professor');
  await page.goto('/conta');
  await page.getByRole('button', { name: /Encerrar: Daniel Nunes, Safari/ }).click();
  await expect(page.getByRole('button', { name: /^Encerrar:/ })).toHaveCount(0);
});

test('sessão parada vence, e só a direção abre a segurança', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/seguranca/auditoria');
  await expect(page.getByText('Acesso não permitido').first()).toBeVisible();
  await page.clock.setFixedTime(new Date(AGORA + 61 * 60_000));
  await page.goto('/alunos');
  await expect(page).toHaveURL(/entrar/);
});
