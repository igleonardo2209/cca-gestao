import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test.beforeEach(async ({ page }) => {
  // Quarta-feira.
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
});
const evento = (page: Page, nome: RegExp) =>
  page.locator('main').getByRole('link', { name: nome }).filter({ visible: true });

test('secretaria cria, muda e exclui um evento de turma', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/calendario/novo?data=2027-03-18');
  await expect(page.getByLabel('Data de término')).toHaveValue('2027-03-18');
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.getByLabel('Tipo de evento')).toBeFocused();
  await page.getByLabel('Tipo de evento').selectOption('Thematic Class');
  await page.getByLabel('Título').fill('Aula de culinária');
  await page.getByLabel('Dia inteiro').uncheck();
  await page.getByLabel('Hora de início').fill('14:00');
  await page.getByLabel('Hora de término').fill('13:00');
  await page.getByLabel('Só algumas turmas').check();
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.getByText('Precisa ser depois do início.')).toBeVisible();
  await page.getByLabel('Hora de término').fill('15:30');
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.getByText('Escolha pelo menos uma turma.')).toBeVisible();
  await semProblemas(page);
  await page.getByLabel('Intro Tarde').check();
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.getByRole('heading', { name: 'Aula de culinária' })).toBeVisible();
  await semProblemas(page);

  await page.getByRole('link', { name: 'Editar' }).click();
  await expect(page.getByLabel('Hora de término')).toHaveValue('15:30');
  await expect(page.getByLabel('Intro Tarde')).toBeChecked();
  await page.getByLabel('Título').fill('Aula de receitas');
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await page.getByRole('link', { name: 'Voltar ao calendário' }).click();
  await evento(page, /Aula de receitas/).click();
  await page.getByRole('button', { name: 'Excluir evento' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir evento' }).click();
  await expect(page.getByText('Evento excluído.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Março de 2027' })).toBeVisible();
  await expect(evento(page, /Aula de receitas/)).toHaveCount(0);
});

test('visões, navegação e filtros', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/calendario');
  await page.getByLabel('Turma', { exact: true }).selectOption({ label: 'Intro Tarde' });
  await expect(evento(page, /Food around/)).toBeVisible();
  await expect(evento(page, /Fiestas/)).toHaveCount(0);
  // O evento de toda a escola vale para a turma também.
  await expect(evento(page, /pedagógica/)).toBeVisible();
  await page.getByLabel('Tipo de evento').selectOption('Thematic Class');
  await expect(evento(page, /pedagógica/)).toHaveCount(0);
  await page.getByLabel('Turma', { exact: true }).selectOption('');
  await page.getByLabel('Tipo de evento').selectOption('');

  await page.getByRole('button', { name: 'Semana', exact: true }).click();
  await expect(evento(page, /pedagógica/)).toBeVisible();
  await expect(evento(page, /Food around/)).toHaveCount(0);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Semana seguinte' }).click();
  await expect(evento(page, /Food around/)).toBeVisible();

  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Mês seguinte' }).click();
  await expect(page.getByRole('heading', { name: 'Julho de 2027' })).toBeVisible();
  // O recesso aparece em cada um dos 13 dias.
  await expect(evento(page, /Recesso de julho.*Sem aula/)).toHaveCount(13);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Hoje', exact: true }).click();
  await page.getByRole('button', { name: 'Mês', exact: true }).click();
  await page.getByRole('link', { name: /^12, .*eventos: 1$/ }).click();
  await expect(page.getByRole('button', { name: 'Dia', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.getByRole('heading', { name: 'Sexta-feira, 12 de março de 2027' }),
  ).toBeVisible();
  await expect(evento(page, /pedagógica/)).toBeVisible();
});

test('anexo é enviado, baixado por quem vê o evento e recusado se o tipo não serve', async ({
  page,
}) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/calendario/novo');
  const campo = page.locator('input[type=file]');
  await campo.setInputFiles({ name: 'virus.exe', mimeType: 'x/y', buffer: Buffer.from('x') });
  await expect(page.getByText('Tipo de arquivo não aceito.')).toBeVisible();
  await campo.setInputFiles({
    name: 'disfarce.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('MZ programa'),
  });
  await expect(page.getByText(/O conteúdo do arquivo não corresponde/)).toBeVisible();
  await campo.setInputFiles([
    {
      name: 'pauta.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7 conteúdo da pauta'),
    },
    {
      name: 'sobra.png',
      mimeType: 'image/png',
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
  ]);
  await page.getByRole('button', { name: 'Remover anexo: sobra.png' }).click();
  await page.getByLabel('Tipo de evento').selectOption('Reunião pedagógica');
  await page.getByLabel('Título').fill('Reunião com pauta');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.getByRole('heading', { name: 'Reunião com pauta' })).toBeVisible();
  const url = page.url();
  await entrarComoOutro(page);
  await page.goto(url);
  await expect(page.getByText('sobra.png')).toHaveCount(0);
  const espera = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar: pauta\.pdf/ }).click();
  const baixado = await espera;
  expect(baixado.suggestedFilename()).toBe('pauta.pdf');
  const partes: Buffer[] = [];
  for await (const p of await baixado.createReadStream()) partes.push(p as Buffer);
  expect(Buffer.concat(partes).toString()).toBe('%PDF-1.7 conteúdo da pauta');
  await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);
});
async function entrarComoOutro(page: Page) {
  await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    b.sessao = null;
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
  });
  await entrarComo(page, 'Professor');
}

test('feriado hoje suspende a aula do professor, que só consulta o calendário', async ({
  page,
}) => {
  await entrarComo(page, 'Direção');
  await page.goto('/calendario/novo');
  await page.getByLabel('Tipo de evento').selectOption('Feriado');
  await expect(page.getByLabel('Dia inteiro')).toHaveCount(0);
  await page.getByLabel('Título').fill('Aniversário da cidade');
  await page.getByRole('button', { name: 'Salvar evento' }).click();
  await expect(page.locator('main').getByText('Sem aula')).toBeVisible();
  await entrarComoOutro(page);
  const proxima = page.locator('cca-proxima-aula');
  await expect(proxima.getByText('Interchange 1 Noite').first()).toBeVisible();
  await expect(proxima.getByText('Acontecendo agora')).toHaveCount(0);
  const eventos = page.locator('.cartao', { hasText: 'Próximos eventos' });
  await expect(eventos.getByText('Aniversário da cidade')).toBeVisible();
  await expect(eventos.getByText(/Fiestas/)).toHaveCount(0);
  await eventos.getByRole('link', { name: 'Ver calendário' }).click();
  await expect(page.getByRole('heading', { name: 'Calendário acadêmico' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Novo evento' })).toHaveCount(0);
  await page.goto('/calendario/novo');
  await expect(page.getByLabel('Título')).toHaveCount(0);
});
