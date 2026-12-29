import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const criterio = (page: Page, n: number) =>
  page.getByRole('group', { name: `Critério ${n}`, exact: true });
const colunas = (page: Page) =>
  page.getByRole('region', { name: 'Como fica no boletim' }).getByRole('columnheader');

test('cadastra um livro novo, com unidades, provas e critérios próprios', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/materiais');
  await page.getByRole('link', { name: 'Novo livro' }).click();
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('Informe a coleção.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Livro' })).toBeFocused();

  await page.getByRole('textbox', { name: 'Livro' }).fill('Espacio Joven B2');
  await page.getByLabel('Coleção').fill('Espacio Joven');
  await page.getByLabel('Idioma', { exact: true }).last().selectOption('Espanhol');
  await page.getByLabel('Nível CEFR').selectOption('B2');
  // O próximo livro só pode ser do mesmo idioma.
  await expect(page.getByLabel('Próximo livro').getByRole('option')).toHaveText([
    'Nenhum',
    ...['A1', 'A2.1', 'A2.2', 'B1.1', 'B1.2'].map((v) => `Espacio Joven ${v}`),
  ]);

  const ativar = page.getByRole('button', { name: 'Salvar e ativar avaliação' });
  await page.getByLabel('Quantidade de unidades').fill('10');
  await page.getByLabel('Unidades por prova').fill('11');
  await page.getByLabel('Unidades por prova').blur();
  await expect(page.getByText('Número inteiro, até o total de unidades.')).toBeVisible();
  await page.getByLabel('Unidades por prova').fill('4');
  await expect(page.getByText('1-4, 5-8, 9-10')).toBeVisible();
  await expect(page.getByText('a última prova cobre menos unidades')).toBeVisible();

  for (const [n, nome, pontos] of [
    [1, 'Prueba escrita', '60'],
    [2, 'Prueba oral', '40'],
  ] as const) {
    await expect(ativar).toBeDisabled();
    await page.getByRole('button', { name: 'Adicionar critério' }).click();
    await expect(criterio(page, n).getByRole('textbox')).toBeFocused();
    await criterio(page, n).getByRole('textbox').fill(nome);
    await criterio(page, n).getByLabel('Pontos').fill(pontos);
  }
  await criterio(page, 1).getByLabel('Mínimo').fill('36');
  await expect(page.getByText('tirar menos de 36 em Prueba escrita.')).toBeVisible();
  await expect(colunas(page)).toHaveText(['Critério', /1-4/, /5-8/, /9-10/]);
  await ativar.click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Salvar e ativar avaliação' })
    .click();
  await expect(page.getByText('Avaliação em uso, versão 1')).toBeVisible();
  await expect(page).toHaveURL(/materiais\/21$/);
  await semProblemas(page);
  await page.reload();
  await expect(page.getByLabel('Nível CEFR')).toHaveValue(/B2/);
  await expect(page.getByLabel('Quantidade de unidades')).toHaveValue('10');
});

test('boletim do Interchange tem 8 lacunas e o do Passages tem 12', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/1');
  await expect(colunas(page)).toHaveCount(9);
  await expect(colunas(page).last()).toContainText('15-16');
  await page.goto('/materiais/5');
  await expect(colunas(page)).toHaveCount(13);
});

test('Espacio Joven: cada unidade tem o valor e o mínimo da própria prova', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/materiais/9');
  await page.getByLabel('Quantidade de unidades').fill('2');
  await page.getByLabel('Unidades por prova').fill('1');
  await page.getByLabel('Cada prova tem seus próprios valores').check();
  const remover = page.getByRole('button', { name: /^Remover critério/ });
  for (let restam = 4; restam > 0; restam--) {
    await expect(remover).toHaveCount(restam);
    await remover.first().click();
  }
  for (const [n, nome] of [
    [1, 'Prova escrita'],
    [2, 'Prova oral'],
  ] as const) {
    await page.getByRole('button', { name: 'Adicionar critério' }).click();
    await criterio(page, n).getByRole('textbox').fill(nome);
  }
  await criterio(page, 1).getByLabel('Tem nota mínima').check();
  const prova = (n: number) => page.getByRole('group', { name: `Unidade ${n}`, exact: true });
  const ativar = page.getByRole('button', { name: 'Salvar e ativar avaliação' });
  const preencher = async (n: number, escrita: string, minimo: string, oral: string) => {
    await prova(n).getByLabel('Prova escrita', { exact: true }).fill(escrita);
    await prova(n).getByLabel('Mínimo em Prova escrita').fill(minimo);
    await prova(n).getByLabel('Prova oral').fill(oral);
  };
  await preencher(1, '30', '18', '70');
  await expect(prova(1)).toContainText('100 de 100 pontos');
  await preencher(2, '45', '27', '50');
  await expect(prova(2)).toContainText('95 de 100 pontos');
  await expect(ativar).toBeDisabled();
  await prova(2).getByLabel('Prova oral').fill('55');
  // Apagar a quantidade para corrigir não perde o que já foi digitado.
  await page.getByLabel('Quantidade de unidades').fill('');
  await expect(prova(2)).toBeHidden();
  await page.getByLabel('Quantidade de unidades').fill('2');
  await expect(prova(2).getByLabel('Prova escrita', { exact: true })).toHaveValue('45');
  await semProblemas(page);
  await ativar.click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Salvar e ativar avaliação' })
    .click();
  await expect(page.getByText('Avaliação em uso, versão 2')).toBeVisible();
  await page.reload();
  await expect(prova(2).getByLabel('Mínimo em Prova escrita')).toHaveValue('27');
  await expect(
    page.getByText('tirar menos que o mínimo daquela prova em Prova escrita.'),
  ).toBeVisible();
});

test('Espacio Joven já vem com todos os pontos, e dá para deixar o professor dividir', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/materiais/9');
  const prova = page.getByRole('group', { name: 'Unidade 1', exact: true });
  await expect(prova.getByLabel('Prova escrita', { exact: true })).toHaveValue('58');
  await expect(prova.getByLabel('Mínimo em Prova escrita')).toHaveValue('23.2');
  await expect(prova.getByLabel('Thematic Class')).toHaveValue('20');
  await expect(prova.getByLabel('Libro de ejercicios')).toHaveValue('11');
  await expect(prova.getByLabel('Participação')).toHaveValue('11');
  await expect(prova).toContainText('100 de 100 pontos');
  for (const n of [2, 3, 4]) await criterio(page, n).getByLabel('O professor divide').check();
  await expect(prova).toContainText('42 para o professor dividir');
  const ativar = page.getByRole('button', { name: 'Salvar e ativar avaliação' });
  await expect(ativar).toBeEnabled();
  await prova.getByLabel('Prova escrita', { exact: true }).fill('100');
  await expect(ativar).toBeDisabled();
  await prova.getByLabel('Prova escrita', { exact: true }).fill('60');
  await expect(ativar).toBeEnabled();
  await semProblemas(page);
});

test('copia a avaliação de outro livro para completar um infantil', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  // Todos os livros já vêm completos: este volta a rascunho, só com a prova escrita.
  await page.evaluate(() => {
    for (const [chave, texto] of Object.entries(localStorage)) {
      if (!texto.includes('"livros":[')) continue;
      const banco = JSON.parse(texto);
      const livro = banco.livros.find((l: { id: number }) => l.id === 8);
      livro.rascunho = {
        ...livro.ativo,
        unidadesPorProva: null,
        criterios: [livro.ativo.criterios[0]],
      };
      livro.ativo = null;
      localStorage.setItem(chave, JSON.stringify(banco));
    }
  });
  await page.reload();
  await page
    .getByRole('link', { name: 'Definir avaliação: Global Changer Starter', exact: true })
    .click();
  await expect(page.getByText('Faltam 40')).toBeVisible();
  await expect(page.getByLabel('Quantidade de unidades')).toHaveValue('8');
  await page.getByLabel('Copiar avaliação de outro livro').selectOption('Passages 1');
  await expect(page.getByText('Total completo')).toBeVisible();
  await expect(colunas(page)).toHaveCount(13);
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('Livro salvo.')).toBeVisible();
  await expect(page.getByText('Avaliação em rascunho')).toBeVisible();
});

test('muda a sequência e impede que ela volte ao começo', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/6');
  await page.getByLabel('Próximo livro').selectOption('Interchange Intro');
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('faria a sequência de livros voltar')).toBeVisible();
  await page.getByLabel('Próximo livro').selectOption('Global Changer Starter');
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await expect(page.getByText('Livro salvo.')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos livros' }).click();
  await expect(page.locator('ol').first().locator('li').last()).toHaveText('Global Changer II');
});

test('avisa antes de perder alterações e permite descartar o rascunho', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/materiais/1');
  await criterio(page, 1).getByLabel('Pontos').fill('30');
  await expect(page.getByText('Passou 5')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos livros' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page).toHaveURL(/materiais\/1$/);
  await page.getByRole('button', { name: 'Salvar livro' }).click();
  await page.getByRole('button', { name: 'Descartar rascunho' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar rascunho' }).click();
  await expect(page.getByText('Total completo')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar aos livros' }).click();
  await expect(page).toHaveURL(/materiais$/);
});

test('professor só consulta', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/materiais');
  await expect(page.getByText('Interchange Intro').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Novo livro' })).toHaveCount(0);
  await page.goto('/materiais/5');
  await expect(page.getByText('tirar menos de 20 em Prova escrita.')).toBeVisible();
  await expect(colunas(page)).toHaveCount(13);
  await expect(page.locator('main form')).toHaveCount(0);
  await semProblemas(page);
});

test('Pippa and Pop não tem prova: só o total leva à recuperação', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/materiais/18');
  await expect(page.getByText('o total dela ficar abaixo de 60 pontos.')).toBeVisible();
  await expect(colunas(page)).toHaveCount(10);
  await semProblemas(page);
});
