import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

// Aqui o sistema abre como a escola o recebe: sem nenhuma pessoa ou turma inventada.
test.use({
  storageState: async ({ baseURL }, use) =>
    use({
      cookies: [],
      origins: [
        {
          origin: baseURL!,
          localStorage: [
            { name: 'CCA_TUTORIAL_VISTO', value: '1' },
            { name: 'CCA_EXEMPLOS', value: 'escola' },
          ],
        },
      ],
    }),
});

const TELAS = {
  Direção: [
    '/',
    '/alunos',
    '/professores',
    '/funcionarios',
    '/turmas',
    '/turmas/1',
    '/horarios',
    '/frequencia',
    '/avaliacoes',
    '/planejamento',
    '/materiais',
    '/matriculas',
    '/champions',
    '/champions/lancar',
    '/conversation-club',
    '/thematic-class',
    '/calendario',
    '/comunicados',
    '/relatorios',
    '/documentos',
    '/gerador',
    '/paineis',
    '/mural',
    '/usuarios',
    '/seguranca',
    '/seguranca/backups',
    '/configuracoes',
    '/ano-letivo',
  ],
  Professor: ['/', '/turmas', '/frequencia', '/avaliacoes', '/planejamento', '/alunos', '/gerador'],
} as const;

for (const [cargo, telas] of Object.entries(TELAS))
  test(`${cargo}: as telas abrem sem alunos e sem erro`, async ({ page }) => {
    test.slow();
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
    await entrarComo(page, cargo as keyof typeof TELAS);
    for (const tela of telas) {
      await page.goto(tela);
      await expect(page.locator('main h1').first(), tela).toBeVisible();
      await expect(page.locator('cca-estado[tipo=erro]'), tela).toHaveCount(0);
      await semProblemas(page);
      expect(await page.locator('main').innerText(), tela).not.toMatch(
        /NaN|undefined|Infinity|Helena Prado|Daniel Nunes|Ana Clara Moura/,
      );
    }
    expect(erros).toEqual([]);
  });

test('a escola completa o livro e o horário de uma turma', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas');
  await expect(page.getByText('Resultados: 46')).toBeVisible();
  await page.goto('/turmas/1/editar');
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Interchange 1 (A2)' });
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  await page.getByLabel('Início', { exact: true }).fill('19:00');
  await page.getByLabel('Fim', { exact: true }).fill('20:30');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /NEVADA/ })).toBeVisible();
  await expect(page.getByText('Interchange 1').first()).toBeVisible();
  await expect(page.getByText('19:00–20:30').first()).toBeVisible();
});

test('Coordenador/Professor tem acesso próprio e dá aula na turma que recebe', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
  await page.goto('/entrar');
  await expect(page.locator('.cargos button')).toHaveText([
    'Direção',
    'Administrador',
    'Coordenação',
    'Coordenador/Professor',
    'Secretaria',
    'Professor',
    'Painéis',
  ]);
  await semProblemas(page);
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas/1/editar');
  await page.getByLabel('Professor titular').selectOption({ label: 'Coordenador/Professor CCA' });
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Interchange 1 (A2)' });
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  await page.getByLabel('Início', { exact: true }).fill('19:00');
  await page.getByLabel('Fim', { exact: true }).fill('20:30');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: /NEVADA/ })).toBeVisible();
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.sessao = null;
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Coordenador/Professor', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sua próxima aula' })).toBeVisible();
  await expect(page.getByText('NEVADA').first()).toBeVisible();
  await page.goto('/turmas');
  await expect(page.getByText('Resultados: 46')).toBeVisible();
});

test('recomeçar pede confirmação', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Apagar tudo e recomeçar' }).click();
  const janela = page.getByRole('alertdialog');
  await expect(janela).toContainText('será perdido');
  await janela.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('O sistema voltou ao início.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Apagar tudo e recomeçar' }).click();
  await janela.getByRole('button', { name: 'Apagar tudo e recomeçar' }).click();
  await expect(page.getByText('O sistema voltou ao início.')).toBeVisible();
});

test('turma da escola sai com o professor dela, e feriado some da folha', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/gerador');
  await page.getByLabel('Turma', { exact: true }).selectOption({ label: '❄️ NEVADA' });
  await expect(page.getByLabel('Professor', { exact: true })).toHaveValue('Amanda');
  await expect(page.getByText('Marque os dias de aula para completar a folha.')).toBeVisible();
  await page.locator('.marca', { hasText: 'Ter' }).click();
  await page.getByLabel('Ano', { exact: true }).fill('2027');
  await page.getByLabel('Período', { exact: true }).selectOption('q1');
  await page.locator('summary', { hasText: 'Datas sem aula' }).click();
  const carnaval = page.getByRole('checkbox', { name: '09/02 Carnaval' });
  await expect(carnaval).toBeChecked();
  const marcas = page.locator('.pg').first().locator('th');
  const antes = await marcas.count();
  await carnaval.uncheck();
  await expect(marcas).toHaveCount(antes + 1);
});

test('turma sem livro nem horário diz o que falta', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas');
  await page.getByLabel('Buscar', { exact: true }).fill('NEVADA');
  await expect(page.getByText('Resultados: 1')).toBeVisible();
  await expect(page.getByText('Horário a definir')).toBeVisible();
  await expect(page.getByText('Livro a definir')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: /NEVADA/ }).click();
  await expect(page.getByRole('heading', { name: /NEVADA/ })).toBeVisible();
  await semProblemas(page);
});
