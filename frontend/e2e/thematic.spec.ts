import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

// As turmas de teste, porque cada livro tem a sua.
test.use({
  storageState: async ({ baseURL }, use) =>
    use({
      cookies: [],
      origins: [{ origin: baseURL!, localStorage: [{ name: 'CCA_TUTORIAL_VISTO', value: '1' }] }],
    }),
});

/** Dois dias próximos em que a turma tem aula, conforme o horário dela, e um terceiro sem aula. */
const diasDaTurma = (page: Page, id: number) =>
  page.evaluate((turmaId) => {
    const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
    const t = b.turmas.find((x: { id: number }) => x.id === turmaId);
    const dias = t.horarios.map((h: { dia: number }) => h.dia);
    const datas = Array.from({ length: 21 }, (_, i) => {
      const d = new Date(Date.UTC(2027, 1, 15 + i));
      return { data: d.toISOString().slice(0, 10), tem: dias.includes(d.getUTCDay()) };
    });
    const com = datas.filter((d) => d.tem).map((d) => d.data);
    return [com[0], com[1], datas.find((d) => !d.tem)!.data];
  }, id);

test('secretaria define o dia para várias turmas e ele aparece no perfil e no calendário', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/thematic-class');
  await expect(page.getByRole('heading', { name: 'Próximas' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Definir dias' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(janela.getByText('Adicione pelo menos uma data.')).toBeVisible();
  const [um, dois, semAula] = await diasDaTurma(page, 48);
  const adicionar = async (data: string) => {
    await janela.getByLabel('Data', { exact: true }).fill(data);
    await janela.getByRole('button', { name: 'Adicionar data' }).click();
    await expect(janela.getByLabel('Data', { exact: true })).toHaveValue('');
  };
  const turma = janela.getByRole('checkbox', { name: 'Teste Interchange 1', exact: false });
  const busca = janela.getByLabel('Buscar turma ou idioma');
  // Só aparece a turma que tem aula em alguma das datas.
  await adicionar(semAula);
  await busca.fill('Teste Interchange 1');
  await expect(turma).toHaveCount(0);
  await adicionar(um);
  await turma.check();
  await expect(janela.getByLabel(/^Data da Thematic/)).toHaveCount(0);
  await adicionar(dois);
  // Com aula nas duas, a pessoa escolhe em qual vai ser.
  await expect(janela.getByText('mais de uma dessas datas: 1', { exact: false })).toBeVisible();
  await janela.getByLabel('Data da Thematic: Teste Interchange 1').selectOption(dois);
  await busca.fill('');
  await janela.getByText(/^Turmas sem horário cadastrado: 46/).click();
  await janela.locator('details').getByRole('checkbox').first().check();
  await expect(janela.getByText('Turmas escolhidas: 2')).toBeVisible();
  await janela.getByLabel('Tema (opcional)').fill('Water');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(page.getByText('Thematic Class salva.')).toBeVisible();
  await page.getByLabel('Buscar turma, tema ou livro').fill('Water');
  await expect(page.getByRole('listitem').filter({ hasText: 'Water' })).toHaveCount(2);

  await page.goto('/turmas/48');
  const secao = page.getByRole('region', { name: 'Thematic Class' });
  await expect(secao.getByRole('listitem').filter({ hasText: 'Water' })).toBeVisible();
  await semProblemas(page);
  await page.goto(`/calendario?visao=dia&data=${dois}`);
  await expect(page.getByText('Thematic Class: Water')).toBeVisible();
});

test('em feriado, a Thematic Class não é marcada e a janela diz por quê', async ({ page }) => {
  // A janela sugere a data de hoje, e 1º de janeiro é feriado.
  await page.clock.setFixedTime(new Date('2027-01-01T14:10:00'));
  await entrarComo(page, 'Direção');
  await page.goto('/turmas/48');
  await page.getByRole('button', { name: 'Marcar Thematic Class' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(page.getByText(/é feriado ou recesso/)).toBeVisible();
});

test('nota nos quatro critérios soma sozinha e chega ao boletim em todas as unidades', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
  await entrarComo(page, 'Direção');
  await page.goto('/turmas/48');
  await page.getByRole('button', { name: 'Marcar Thematic Class' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Tema (opcional)').fill('Water');
  await janela.getByLabel('13-14').check();
  await janela.getByLabel('15-16').check();
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await page.getByRole('link', { name: /^Lançar notas: Water/ }).click();
  await expect(page.getByText('20 pontos, até 5 em cada critério')).toBeVisible();

  const aluno = page.getByRole('group').first();
  await aluno.getByLabel('Fala').fill('6');
  await aluno.getByLabel('Desenvoltura').fill('4,5');
  await expect(aluno.getByText('De 0 a 5', { exact: false })).toBeVisible();
  await aluno.getByLabel('Fala').fill('5');
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(aluno.getByText('Preencha os quatro critérios', { exact: false })).toBeVisible();
  await aluno.getByLabel('Criatividade').fill('4');
  await aluno.getByLabel('Capricho').fill('3,5');
  await expect(aluno.getByText('Total: 17 / 20')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar notas' }).click();
  await expect(
    page.getByText(/Notas salvas. Pontuação cadastrada no CCA Champions: Teste/),
  ).toBeVisible();
  // Uma nota, 5 pontos para a turma no Champions, sem lançar nada lá.
  await expect(page.getByText('A turma Teste Interchange 1 ganhou 5 pontos')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: 'Ver histórico' }).click();
  await expect(page.getByRole('heading', { name: 'Teste Interchange 1' })).toBeVisible();
  const linha = page
    .getByRole('listitem')
    .filter({ hasText: 'Nota da Thematic Class' })
    .filter({ hasText: 'Water' });
  await expect(linha.getByText('1 aluno × 5 pontos')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: /Apresentação/ }).click();
  await expect(page.getByText('Mostrando só esta forma')).toBeVisible();
  await expect(linha).toBeVisible();
  await page.getByRole('link', { name: 'Voltar ao CCA Champions' }).click();
  await page.getByRole('link', { name: 'Lançar pontos' }).click();
  await page.getByRole('button', { name: /Teste Interchange 1/ }).click();
  const apresentacao = page.getByRole('group', { name: /Apresentação/ });
  await expect(
    apresentacao.getByText(/com nota na Thematic Class desta semana: \+\d/),
  ).toBeVisible();
  await expect(apresentacao.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Salvar pontos' })).toHaveCount(0);
  await semProblemas(page);
  await page.getByRole('link', { name: 'Voltar ao CCA Champions' }).click();
  await page.getByRole('link', { name: 'Ver histórico: Teste Interchange 1' }).click();
  await linha.getByRole('link', { name: /^Abrir/ }).click();
  await page.reload();
  await expect(aluno.getByLabel('Capricho')).toHaveValue('3,5');

  // Na tela de notas aparece pronta, sem campo para digitar.
  for (const prova of [7, 8]) {
    await page.goto(`/avaliacoes/48/${prova}`);
    await expect(page.getByRole('link', { name: 'Abrir Thematic Class: Water' })).toBeVisible();
    await expect(page.getByText('Muda na Thematic Class').first()).toBeVisible();
  }
  await semProblemas(page);
});

test('livro sem nota de Thematic Class aceita o dia e explica', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/thematic-class');
  await page.getByRole('button', { name: 'Definir dias' }).click();
  const janela = page.getByRole('dialog');
  // Uma data digitada e não adicionada entra na lista ao salvar.
  const pippa = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!).turmas.find(
        (t: { nome: string }) => t.nome === 'Teste Pippa and Pop I',
      ).id as number,
  );
  await janela.getByLabel('Data', { exact: true }).fill((await diasDaTurma(page, pippa))[0]);
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await janela.getByLabel('Buscar turma ou idioma').fill('Teste Pippa');
  await janela.getByRole('checkbox', { name: 'Teste Pippa and Pop I', exact: true }).check();
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(page.getByText('Thematic Class salva.')).toBeVisible();
  await page.getByLabel('Buscar turma, tema ou livro').fill('Teste Pippa');
  await page
    .getByRole('link', { name: /^Abrir: Tema a definir/ })
    .first()
    .click();
  await expect(
    page.getByText('O livro desta turma não tem nota de Thematic Class', { exact: false }),
  ).toBeVisible();
  await semProblemas(page);
  await page.goto('/thematic-class/99999');
  await expect(
    page.getByText('Esta Thematic Class não existe mais', { exact: false }),
  ).toBeVisible();
});
