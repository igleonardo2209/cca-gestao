import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const cartoes = (page: Page) => page.locator('cca-cartao-turma');
const ficha = (page: Page) => page.locator('main');
const confirmar = (page: Page, nome: string) =>
  page.getByRole('alertdialog').getByRole('button', { name: nome }).click();
const iso = (somar = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + somar);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

async function preencher(page: Page, nome: string, professor: string) {
  await page.getByLabel('Nome da turma').fill(nome);
  await page.locator('main').getByLabel('Idioma', { exact: true }).selectOption('Inglês');
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Interchange 3 (B1)' });
  await page.getByLabel('Professor titular').selectOption(professor);
  await page.getByLabel('Limite de alunos').fill('8');
}

test('cadastra turma com dois dias, valida e impede conflito para a secretaria', async ({
  page,
}) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas');
  await page.getByRole('link', { name: 'Nova turma' }).click();
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByLabel('Nome da turma')).toBeFocused();
  await expect(page.getByText('Número inteiro de 1 a 100.')).toBeVisible();
  await preencher(page, 'Interchange 3 Tarde', 'Daniel Nunes');
  await expect(page.getByText('Disponibilidade de Daniel Nunes:')).toBeVisible();
  const h1 = page.getByRole('group', { name: 'Horário 1' });
  await h1.getByLabel('Dia').selectOption('Segunda-feira');
  await h1.getByLabel('Início').fill('15:00');
  await h1.getByLabel('Fim').fill('16:00');
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  const h2 = page.getByRole('group', { name: 'Horário 2' });
  await expect(h2.getByLabel('Início')).toHaveValue('15:00');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  const conflito = page.getByRole('alertdialog');
  await expect(conflito).toContainText('Daniel Nunes já dá aula em Colômbia');
  await expect(conflito.getByRole('button', { name: 'Autorizar exceção' })).toHaveCount(0);
  await semProblemas(page);
  await conflito.getByRole('button', { name: 'Voltar e ajustar' }).click();
  await h1.getByLabel('Dia').selectOption('Quinta-feira');
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByRole('heading', { name: 'Interchange 3 Tarde' })).toBeVisible();
  await expect(ficha(page).getByText('Ter e qui, 15:00–16:00')).toBeVisible();
});

test('direção autoriza a exceção, que fica no histórico', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/turmas/nova');
  await preencher(page, 'Turma com exceção', 'Daniel Nunes');
  const h1 = page.getByRole('group', { name: 'Horário 1' });
  await h1.getByLabel('Início').fill('15:00');
  await h1.getByLabel('Fim').fill('16:00');
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await confirmar(page, 'Autorizar exceção');
  await expect(page.getByRole('heading', { name: 'Turma com exceção' })).toBeVisible();
  await expect(page.getByText('Exceção autorizada: professor com outra aula')).toBeVisible();
});

test('inclui, transfere e retira aluno, preservando o histórico', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas/6');
  await expect(page.getByText('Nenhum aluno na turma.')).toBeVisible();
  const novo = page.getByLabel('Aluno para incluir');
  await novo.selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Incluir na turma' }).click();
  await expect(page.getByRole('heading', { name: 'Alunos (1)' })).toBeVisible();
  await page.getByRole('button', { name: /^Transferir: / }).click();
  await page.getByLabel('Nova turma').selectOption({ index: 1 });
  await semProblemas(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Transferir' }).click();
  await expect(page.getByRole('heading', { name: 'Alunos (0)' })).toBeVisible();
  await expect(page.getByText(/· Transferido/)).toBeVisible();
  await semProblemas(page);

  await page.goto('/turmas/3');
  await expect(page.getByRole('heading', { name: 'Alunos (4)' })).toBeVisible();
  await page
    .getByRole('button', { name: /^Retirar: / })
    .first()
    .click();
  await confirmar(page, 'Retirar');
  await expect(page.getByRole('heading', { name: 'Alunos (3)' })).toBeVisible();
});

test('ficha do aluno mostra a turma e sugere turma com vaga', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/alunos/21');
  await expect(page.getByText('Sem turma.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Colocar em Egito/ }).click();
  await expect(ficha(page).getByRole('link', { name: 'Egito' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('link', { name: 'Ver na grade' }).click();
  await expect(page).toHaveURL(/\/horarios\?aluno=21/);
  await expect(ficha(page).getByRole('link', { name: /Egito/ })).toHaveCount(2);
});

test('substituição aparece na turma e na lista, e pode ser removida', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/turmas/3');
  await page.getByRole('button', { name: 'Registrar substituição' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Professor substituto').selectOption('Caio Mendonça');
  await janela.getByLabel('Até').fill(iso(6));
  await janela.getByLabel('Motivo').fill('Consulta médica');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Registrar substituição' }).click();
  // Caio só tem disponibilidade a partir das 17h; a aula começa às 16h.
  await expect(page.getByRole('alertdialog')).toContainText('não tem disponibilidade');
  await confirmar(page, 'Autorizar exceção');
  await expect(page.getByText('Substituto hoje')).toBeVisible();
  await page.goto('/turmas');
  await expect(page.getByText('Hoje com Caio Mendonça')).toBeVisible();
  await page.goto('/turmas/3');
  await page.getByRole('button', { name: 'Remover: Caio Mendonça' }).click();
  await confirmar(page, 'Remover');
  await expect(page.getByText('Nenhuma substituição.')).toBeVisible();
});

test('turma com alunos não encerra; vazia, encerra e fica só para consulta', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas/1');
  await expect(page.getByText('só encerra no fim do curso')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Encerrar turma' })).toHaveCount(0);
  await page.goto('/turmas/6');
  await page.getByRole('button', { name: 'Encerrar turma' }).click();
  await confirmar(page, 'Encerrar turma');
  await expect(page.getByText('Encerrada', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar dados' })).toHaveCount(0);
});

test('secretaria muda o nome e o emoji de uma turma que já tem alunos', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas/1/editar');
  await expect(page.getByLabel('Nome da turma')).toHaveValue('Colômbia');
  await expect(page.getByRole('img', { name: 'Escolhido: 🇨🇴' })).toBeVisible();
  await page.getByLabel('Nome da turma').fill('Foguetes');
  await page.getByRole('button', { name: 'Trocar bandeira ou emoji' }).click();
  const janela = page.getByRole('dialog');
  const lista = janela.getByRole('group', { name: 'Emojis' });
  // Bandeiras primeiro, com todos os países.
  await expect(lista.getByRole('button', { name: 'bandeira: Colômbia' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await lista.getByRole('button').count()).toBeGreaterThan(260);
  // Bandeira que a fonte não tem sairia como letras.
  await expect(lista.getByText('🇨🇶')).toHaveCount(0);
  await semProblemas(page);
  await lista.getByRole('button').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(lista.getByRole('button').nth(1)).toBeFocused();
  await janela.getByRole('button', { name: 'Pessoas e gestos' }).click();
  await janela.getByRole('button', { name: 'Pele morena escura' }).click();
  await expect(lista.getByRole('button', { name: 'mão acenando', exact: true })).toHaveText('👋🏾');
  await semProblemas(page);
  await janela.getByLabel('Buscar').fill('xyzw');
  await expect(janela.getByText('Nenhum emoji encontrado.')).toBeVisible();
  await janela.getByLabel('Buscar').fill('foguete');
  await lista.getByRole('button', { name: 'foguete', exact: true }).click();
  await expect(janela).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Escolhido: 🚀' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '🚀 Foguetes' })).toBeVisible();
  await page.goto('/turmas');
  await expect(cartoes(page).filter({ hasText: 'Foguetes' })).toContainText('🚀');
});

test('nome e emoji de outra turma ativa são recusados, dizendo de quem são', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas/1/editar');
  await page.getByLabel('Nome da turma').fill('jordânia');
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByText('Já existe uma turma ativa com esse nome.')).toBeVisible();
  await page.getByLabel('Nome da turma').fill('Foguetes');
  await page.getByRole('button', { name: 'Trocar bandeira ou emoji' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'bandeira: Jordânia' }).click();
  await page.getByRole('button', { name: 'Salvar turma' }).click();
  await expect(page.getByText('A turma Jordânia já usa esse emoji. Escolha outro.')).toBeVisible();
  await semProblemas(page);
});

test('nome da turma nova sugere só países ainda sem turma, com a bandeira', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/turmas/nova');
  const nome = page.getByLabel('Nome da turma');
  await nome.click();
  const opcoes = page.getByRole('listbox', { name: 'Países ainda sem turma' }).getByRole('option');
  // 195 países menos as 6 turmas de exemplo e a Islândia, de uma turma já encerrada.
  await expect(opcoes).toHaveCount(188);
  await nome.pressSequentially('co');
  await expect(opcoes).toHaveText([
    /Comores/,
    /Coreia do Norte/,
    /Coreia do Sul/,
    /Costa do Marfim/,
    /Costa Rica/,
  ]);
  await semProblemas(page);
  await opcoes.filter({ hasText: 'Coreia do Sul' }).click();
  await expect(nome).toHaveValue('Coreia do Sul');
  await expect(page.getByRole('img', { name: 'Escolhido: 🇰🇷' })).toBeVisible();
  await nome.fill('Islândia');
  await expect(opcoes).toHaveCount(0);
  // Outro país troca a bandeira sugerida; outro nome qualquer continua valendo.
  await nome.fill('japao');
  await opcoes.first().click();
  await expect(page.getByRole('img', { name: 'Escolhido: 🇯🇵' })).toBeVisible();
  await nome.fill('Foguetes');
  await expect(opcoes).toHaveCount(0);
  await semProblemas(page);
});

test('turmas em cartões: filtra, busca pelo professor, abre e volta na mesma visão', async ({
  page,
}) => {
  await entrarComo(page, 'Coordenação');
  await page.goto('/turmas');
  await expect(cartoes(page)).toHaveCount(6);
  await expect(page.getByRole('link', { name: 'Nova turma' })).toHaveCount(0);
  await expect(cartoes(page).first()).toContainText('4 de 5 alunos');
  // O progresso é do livro, não da lotação.
  await expect(cartoes(page).first()).toContainText(/Progresso no livro\s*\d+%/);
  await expect(cartoes(page).first()).toContainText('de 150 páginas');
  await expect(cartoes(page).filter({ hasText: 'Espacio Joven' })).toContainText(
    'Falta o total de páginas do livro',
  );
  await semProblemas(page);
  await page.getByLabel('Vagas').selectOption('Lotada');
  await expect(cartoes(page)).toHaveCount(1);
  await page.getByLabel('Vagas').selectOption('Todas');
  await page.getByLabel('Buscar', { exact: true }).fill('renata');
  await expect(cartoes(page)).toHaveCount(1);
  await page.getByLabel('Buscar', { exact: true }).fill('xyz');
  await expect(page.getByText('Nada encontrado para “xyz”.')).toBeVisible();
  await page.getByLabel('Buscar', { exact: true }).fill('');

  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(6);
  await semProblemas(page);
  await page.getByRole('link', { name: 'Abrir turma: Colômbia' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Colômbia/ })).toBeVisible();
  await page.goBack();
  await expect(page.locator('tbody tr')).toHaveCount(6);
  await page.getByRole('button', { name: 'Cartões' }).click();
  // O cartão inteiro é o link, não só o nome: `force` toca no rodapé mesmo coberto por ele.
  await cartoes(page).first().locator('cca-medida-cartao').click({ force: true });
  await expect(page).toHaveURL(/\/turmas\/1$/);
});

test('grade filtra por professor e idioma e abre a turma', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/horarios');
  const aulas = ficha(page).locator('cca-cartao-aula a');
  await page.getByRole('button', { name: 'Semana', exact: true }).click();
  await expect(aulas).toHaveCount(12);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Por professor' }).click();
  await expect(page).toHaveURL(/visao=professores/);
  await expect(aulas).toHaveCount(12);
  await expect(ficha(page).locator('tbody th', { hasText: 'Caio Mendonça' })).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Por dia' }).click();
  await page.getByRole('button', { name: /^Seg/ }).click();
  const naSegunda = await aulas.count();
  expect(naSegunda).toBeGreaterThan(0);
  expect(naSegunda).toBeLessThan(12);
  await semProblemas(page);
  await page.getByRole('button', { name: 'Semana', exact: true }).click();
  await page.getByLabel('Professor', { exact: true }).selectOption('Caio Mendonça');
  await expect(aulas).toHaveCount(4);
  await page.reload();
  await expect(aulas).toHaveCount(4);
  await page.locator('main').getByLabel('Idioma', { exact: true }).selectOption('Espanhol');
  await expect(page.getByText('Nenhuma aula com estes filtros.')).toBeVisible();
  await page.getByLabel('Professor', { exact: true }).selectOption('Todos');
  await aulas.first().click();
  await expect(page.getByRole('heading', { name: 'Peru' })).toBeVisible();
});

test('horários da escola: nenhuma aula cobre outra, nem com muitas no mesmo horário', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.removeItem('CCA_EXEMPLOS'));
  await entrarComo(page, 'Direção');
  for (const visao of ['semana', 'dia', 'professores']) {
    await page.goto(`/horarios?visao=${visao}&dia=1`);
    const aulas = page.locator('cca-cartao-aula a');
    await expect(aulas.first()).toBeVisible();
    const problemas = await aulas.evaluateAll((todas) => {
      const r = todas.map((e) => e.getBoundingClientRect());
      const cobre = r.some((a, i) =>
        r.some(
          (b, j) =>
            j > i &&
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1,
        ),
      );
      return { cobre, cortadas: todas.filter((e) => e.scrollHeight > e.clientHeight + 1).length };
    });
    expect(problemas, visao).toEqual({ cobre: false, cortadas: 0 });
  }
  await page.getByText(/^Turmas sem horário: \d+/).click();
  await expect(page.locator('cca-todas-as-aulas details a').first()).toBeVisible();
  await semProblemas(page);
});

test('professor vê só as próprias turmas e alunos, sem dados pessoais', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/turmas');
  await expect(cartoes(page)).toHaveCount(3);
  await page.goto('/horarios');
  await expect(ficha(page).locator('section li a')).toHaveCount(6);
  await expect(page.getByLabel('Professor', { exact: true })).toHaveCount(0);
  await page.goto('/alunos');
  await expect(page.locator('cca-cartao-aluno')).toHaveCount(9);
  await page.goto('/alunos/1');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(ficha(page).getByText('CPF', { exact: true })).toHaveCount(0);
  await semProblemas(page);
  await page.goto('/turmas/4');
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
});
