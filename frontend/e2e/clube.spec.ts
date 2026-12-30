import { expect, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

test('secretaria cria um encontro, marca a presença e os pontos vão para o Champions', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/conversation-club');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Novo encontro' }).click();
  const janela = page.getByRole('dialog');
  // Ao terminar de abrir, a janela leva o cursor ao primeiro campo; texto digitado antes se perde.
  await expect(janela.locator('input').first()).toBeFocused();
  await janela.getByLabel('Início').fill('20:00');
  await janela.getByLabel('Fim').fill('21:00');
  await janela.getByLabel('Tema (opcional)').fill('Festas juninas');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar encontro' }).click();
  await expect(page.getByText('Encontro salvo.')).toBeVisible();

  await page.getByRole('link', { name: /^Presença: Festas juninas/ }).click();
  await expect(page.getByRole('heading', { name: 'Festas juninas' })).toBeVisible();
  const busca = page.getByRole('combobox', { name: 'Pesquisar aluno' });
  const marcar = async (texto: string, nome: string) => {
    await busca.fill(texto);
    await page.getByRole('option', { name: nome }).click();
    await expect(page.getByText(`Presença de ${nome} salva.`)).toBeVisible();
    await expect(busca).toHaveValue('');
  };
  await marcar('gabri', 'Gabriela Souto');
  await marcar('ana cl', 'Ana Clara Moura');
  await expect(page.getByRole('heading', { name: 'Presentes (2)' })).toBeVisible();
  // Quem já veio aparece na busca, mas não entra de novo.
  await busca.fill('gabri');
  await expect(page.getByRole('option', { name: /já marcado/ })).toBeDisabled();
  await busca.fill('zzz');
  await expect(page.getByText('Nenhum aluno com este nome.')).toBeVisible();
  await busca.fill('');
  await page.getByRole('button', { name: 'Venceu a dinâmica: Gabriela Souto' }).click();
  await expect(page.getByText('25 pontos')).toBeVisible();
  await semProblemas(page);
  // Nada para salvar: ao voltar, está tudo lá.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Presentes (2)' })).toBeVisible();

  await page.getByRole('link', { name: 'Ver encontros' }).click();
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Festas juninas' }).getByText('2 presentes'),
  ).toBeVisible();
  await page.goto('/champions/lancar');
  await page.getByRole('button', { name: /Colômbia/ }).click();
  const presenca = page.getByRole('group', { name: /Presença/ });
  await expect(presenca.getByText(/na Conversation Club desta semana/)).toBeVisible();
  await expect(presenca.getByRole('button')).toHaveCount(0);
  await semProblemas(page);
});

test('marca pelo teclado, uma pessoa atrás da outra, e tira quem entrou por engano', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/conversation-club/5');
  const busca = page.getByRole('combobox', { name: 'Pesquisar aluno' });
  // Alunos de turmas de outro professor também aparecem aqui.
  for (const nome of ['Érica Lima', 'Bruno Sales']) {
    await busca.pressSequentially(nome.toLowerCase().replace('é', 'e'));
    await expect(page.getByRole('option', { name: nome })).toBeVisible();
    // Uma pessoa não aperta Enter antes de ver a sugestão marcada; o teste apertava.
    await expect(busca).toHaveAttribute('aria-activedescendant', /./);
    await busca.press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'Presentes (2)' })).toBeVisible();
  await page.getByRole('button', { name: 'Tirar: Érica Lima' }).click();
  await expect(page.getByRole('heading', { name: 'Presentes (1)' })).toBeVisible();
  await expect(busca).toBeFocused();
});

test('a busca mostra só os nomes que começam com as letras digitadas', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/conversation-club/5');
  const busca = page.getByRole('combobox', { name: 'Pesquisar aluno' });
  const nomes = page.getByRole('option').locator('strong');
  for (const letras of ['c', 'ca', 'CA', 'm']) {
    await busca.fill(letras);
    // Espera a lista trocar: todos os nomes começam com as letras.
    await expect
      .poll(async () => {
        const lista = await nomes.allInnerTexts();
        return (
          lista.length > 0 &&
          lista.every((n) => n.toLowerCase().startsWith(letras.toLowerCase())) &&
          lista.join() === [...lista].sort((a, b) => a.localeCompare(b, 'pt-BR')).join()
        );
      })
      .toBe(true);
  }
  // Sobrenome e turma não entram na busca; acento e espaço a mais não atrapalham.
  for (const texto of ['souto', 'colombia']) {
    await busca.fill(texto);
    await expect(page.getByText('Nenhum aluno com este nome.')).toBeVisible();
  }
  await busca.fill(' erica  li');
  await expect(nomes).toHaveText(['Érica Lima']);
});

test('Enter antes de a sugestão ficar marcada também marca a presença', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/conversation-club/5');
  const busca = page.getByRole('combobox', { name: 'Pesquisar aluno' });
  const rapido = (texto: string) =>
    busca.evaluate((campo: HTMLInputElement, v) => {
      campo.focus();
      campo.value = v;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      campo.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          keyCode: 13,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, texto);
  await rapido('erica lima');
  await expect(page.getByRole('heading', { name: 'Presentes (1)' })).toBeVisible();
  await expect(busca).toHaveValue('');
  await expect(page.getByRole('option')).toHaveCount(0);
  await rapido('bruno sales');
  await expect(page.getByRole('heading', { name: 'Presentes (2)' })).toBeVisible();
  // Quem já veio, ou nome que não existe, não marca ninguém.
  await rapido('bruno sales');
  await rapido('zzz');
  await expect(page.getByText('Nenhum aluno com este nome.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Presentes (2)' })).toBeVisible();
});

test('professor vê só os encontros dele, e a ficha do aluno mostra quando ele foi', async ({
  page,
}) => {
  await entrarComo(page, 'Professor');
  await page.goto('/conversation-club');
  await page.getByRole('button', { name: 'Novo encontro' }).click();
  const professor = page.getByRole('dialog').getByLabel('Professor');
  await expect(professor.locator('option')).toHaveCount(2);
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  await page.goto('/alunos/1');
  await expect(page.getByRole('heading', { name: /^Conversation Club \(/ })).toBeVisible();
  await semProblemas(page);
});

test('excluir um encontro com presença avisa que os pontos saem', async ({ page }) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/conversation-club');
  const linhas = page.getByRole('listitem').filter({ hasText: /presente/ });
  await expect(linhas.first()).toBeVisible();
  const antes = await linhas.count();
  await linhas
    .first()
    .getByRole('button', { name: /^Excluir/ })
    .click();
  const aviso = page.getByRole('alertdialog');
  await expect(aviso.getByText(/os pontos deste encontro saem/)).toBeVisible();
  await aviso.getByRole('button', { name: 'Excluir' }).click();
  await expect(linhas).toHaveCount(antes - 1);
});

test('o encontro marcado pela secretaria aparece no início do professor e abre a presença', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/conversation-club');
  await page.getByRole('button', { name: 'Novo encontro' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Tema (opcional)').fill('Festas pelo mundo');
  await expect(janela.getByLabel('Professor').locator('option:checked')).toHaveText('Daniel Nunes');
  await janela.getByRole('button', { name: 'Salvar encontro' }).click();
  await expect(page.getByText('Encontro salvo.')).toBeVisible();
  await page.locator('header button.usuario').click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page.getByRole('button', { name: 'Professor', exact: true })).toBeVisible();
  await entrarComo(page, 'Professor');
  await expect(page.getByRole('heading', { name: 'Sua Conversation Club' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: /^Abrir Conversation Club: Festas pelo mundo/ }).click();
  await expect(page.getByRole('heading', { name: 'Festas pelo mundo' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Pesquisar aluno' })).toBeVisible();
});
