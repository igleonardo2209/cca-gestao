import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

// As turmas de teste, porque cada livro tem a sua.
test.use({
  storageState: async ({ baseURL }, use) =>
    use({
      cookies: [],
      origins: [{ origin: baseURL!, localStorage: [{ name: 'CCA_TUTORIAL_VISTO', value: '1' }] }],
    }),
});

test('secretaria define o dia para várias turmas e ele aparece no perfil e no calendário', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/thematic-class');
  await expect(page.getByRole('heading', { name: 'Próximas' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Definir dias' }).click();
  const janela = page.getByRole('dialog');
  const data = await janela.getByLabel('Data').inputValue();
  await janela.getByLabel('Tema (opcional)').fill('Water');
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(janela.getByText('Escolha', { exact: false }).first()).toBeVisible();
  await janela.getByLabel('Buscar turma ou idioma').fill('Teste Interchange');
  await janela.getByRole('button', { name: 'Marcar todas da lista' }).click();
  await expect(janela.getByText('Turmas escolhidas: 4')).toBeVisible();
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar Thematic Class' }).click();
  await expect(page.getByText('Thematic Class salva.')).toBeVisible();
  await page.getByLabel('Buscar turma, tema ou livro').fill('Water');
  await expect(page.getByRole('listitem').filter({ hasText: 'Water' })).toHaveCount(4);

  await page.goto('/turmas/48');
  const secao = page.getByRole('region', { name: 'Thematic Class' });
  await expect(secao.getByRole('listitem').filter({ hasText: 'Water' })).toBeVisible();
  await semProblemas(page);
  await page.goto(`/calendario?visao=dia&data=${data}`);
  await expect(page.getByText('Thematic Class: Water')).toBeVisible();
});

test('nota nos quatro critérios soma sozinha e chega ao boletim em todas as unidades', async ({
  page,
}) => {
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
  await expect(page.getByText('Notas salvas. A soma já está no boletim.')).toBeVisible();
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
  await janela.getByLabel('Buscar turma ou idioma').fill('Teste Pippa');
  await janela.getByRole('checkbox').first().check();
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
