import { expect, Page, test } from '@playwright/test';
import { comSenha, entrarComo, semProblemas } from './apoio';

// Os letreiros não param nunca, e a conferência de acessibilidade espera as animações.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

async function ligarTv(page: Page) {
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Painéis', exact: true }).click();
  await expect(page).toHaveURL(/\/paineis\/tela/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
const painel = async (page: Page, id: string, titulo: string) => {
  await page.goto(`/paineis/tela?painel=${id}`);
  await expect(page.getByRole('heading', { name: titulo }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Pausar' }).click();
};

test('a conta da TV abre direto na tela e não chega ao resto do sistema', async ({ page }) => {
  await ligarTv(page);
  for (const url of ['/alunos/1', '/dashboard', '/paineis', '/champions', '/mural', '/conta']) {
    await page.goto(url);
    await expect(page).toHaveURL(/\/paineis\/tela/);
  }
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/entrar/);
});

test('entrando com usuário e senha, o painel só mostra: sem menu e sem nada para alterar', async ({
  page,
}) => {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill('ccapainelrecep');
  await page.getByLabel('Senha', { exact: true }).fill('demo-cca-2027');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/paineis\/tela/);
  await painel(page, 'champions', 'Top 3');
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  // Desligar e ligar a TV não pede a senha de novo.
  await page.goto('/');
  await expect(page).toHaveURL(/\/paineis\/tela/);
});

for (const [id, titulo] of [
  ['aniversariantes', 'Aniversariantes do mês'],
  ['avisos', 'Avisos'],
  ['champions', 'Top 3'],
  ['eventos', 'Eventos e feriados'],
])
  test(`painel de ${id} aparece inteiro e acessível`, async ({ page }) => {
    await ligarTv(page);
    await painel(page, id, titulo);
    await semProblemas(page);
    // Nenhum nome nem idade cortados com reticências.
    const cortados = await page
      .locator('cca-aniversarios-tv :is(strong, em)')
      .evaluateAll((l) =>
        l
          .filter(
            (e) =>
              e.scrollWidth > e.clientWidth ||
              e.getBoundingClientRect().right > e.parentElement!.getBoundingClientRect().right + 1,
          )
          .map((e) => e.textContent),
      );
    expect(cortados).toEqual([]);
  });

test('a idade dos aniversariantes aparece, e a secretaria pode tirar', async ({ page }) => {
  const idade = page.locator('cca-aniversarios-tv').getByText(/\d+ anos/);
  await entrarComo(page, 'Secretaria');
  await painel(page, 'aniversariantes', 'Aniversariantes do mês');
  await expect(idade.first()).toBeVisible();
  await page.goto('/paineis');
  const opcao = page.getByLabel('Mostrar a idade dos aniversariantes');
  await expect(opcao).toBeChecked();
  await semProblemas(page);
  await opcao.uncheck();
  await page.getByRole('button', { name: 'Salvar o que aparece' }).click();
  await expect(page.getByText('Os painéis mudam em até um minuto.')).toBeVisible();
  await painel(page, 'aniversariantes', 'Aniversariantes do mês');
  await expect(idade).toHaveCount(0);
  // Sem o painel, a opção não faz sentido e some.
  await page.goto('/paineis');
  await expect(opcao).not.toBeChecked();
  await page.getByLabel('Aniversariantes do mês').uncheck();
  await expect(opcao).toHaveCount(0);
});

test('as telas trocam sozinhas, param na pausa e passam à mão', async ({ page }) => {
  await page.clock.install();
  await ligarTv(page);
  const titulo = page.getByRole('heading', { level: 1 });
  const primeiro = await titulo.textContent();
  await page.clock.runFor(21_000);
  await expect(titulo).not.toHaveText(primeiro!);
  const segundo = await titulo.textContent();
  await page.getByRole('button', { name: 'Pausar' }).click();
  await page.clock.runFor(45_000);
  await expect(titulo).toHaveText(segundo!);
  await page.getByRole('button', { name: 'Tela anterior' }).click();
  await expect(titulo).toHaveText(primeiro!);
});

test('secretaria escolhe o que aparece e escreve um aviso', async ({ page }) => {
  await entrarComo(page, 'Secretaria');
  await page.goto('/paineis');
  await page.getByRole('checkbox', { name: 'Eventos e feriados' }).uncheck();
  await page.getByLabel('Segundos em cada tela').fill('5');
  await page.getByRole('button', { name: 'Salvar o que aparece' }).click();
  await expect(page.getByText('Número inteiro fora do limite.')).toBeVisible();
  await page.getByLabel('Segundos em cada tela').fill('30');
  await page.getByRole('button', { name: 'Salvar o que aparece' }).click();
  await expect(page.getByText('Os painéis mudam em até um minuto.')).toBeVisible();

  await page.getByRole('button', { name: 'Novo aviso' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByRole('button', { name: 'Salvar aviso' }).click();
  await expect(janela.getByText('Preencha este campo.')).toBeVisible();
  await janela.getByLabel('Texto do aviso').fill('Feira de livros no sábado.');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Salvar aviso' }).click();
  await expect(janela).toBeHidden();
  await expect(page.getByText('Feira de livros no sábado.')).toBeVisible();
  await semProblemas(page);
  await painel(page, 'avisos', 'Avisos');
  await expect(page.getByText('Feira de livros no sábado.')).toBeVisible();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page).toHaveURL(/\/paineis$/);
});

test('o título de cada painel não encosta no relógio nem no logo', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
  await entrarComo(page, 'Direção');
  for (const idioma of ['pt-BR', 'en', 'es']) {
    await page.evaluate((i) => {
      const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
      for (const u of b.usuarios) u.preferencias = { ...u.preferencias, idioma: i };
      localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
    }, idioma);
    for (const qual of ['aniversariantes', 'avisos', 'eventos']) {
      await page.goto('/paineis/tela?painel=' + qual);
      await expect(page.locator(`.tela.${qual} h1`)).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', idioma);
      const batem = await page.locator('.tela header').evaluate(async (h) => {
        await document.fonts.ready;
        const r = document.createRange();
        // O contorno do texto, não o da caixa em volta dele.
        const contorno = (s: string) => {
          const e = h.querySelector(s)!;
          if (s === 'img') return e.getBoundingClientRect();
          r.selectNodeContents(e);
          return r.getBoundingClientRect();
        };
        const t = contorno('h1');
        return ['img', '.relogio strong', '.relogio span'].filter((s) => {
          const b = contorno(s);
          return t.left < b.right && t.right > b.left && t.top < b.bottom && t.bottom > b.top;
        });
      });
      expect(batem, `${qual} em ${idioma}`).toEqual([]);
    }
  }
});

test('eventos de nome comprido aparecem inteiros, de um a seis na tela', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
  await entrarComo(page, 'Direção');
  for (const quantos of [6, 5, 2, 1]) {
    await page.evaluate((n) => {
      const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
      const modelo = b.eventos.find((e: { tipo: string }) => e.tipo === 'FERIADO');
      b.eventos = Array.from({ length: n }, (_, i) => ({
        ...modelo,
        ...{ id: 9000 + i, inicio: `2027-03-2${i}`, fim: `2027-04-0${i + 1}` },
        titulo:
          'Apresentação de encerramento do semestre com as famílias dos alunos de todas as turmas',
      }));
      localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
    }, quantos);
    await painel(page, 'eventos', 'Eventos e feriados');
    const cartoes = page.locator('cca-eventos-tv article');
    await expect(cartoes).toHaveCount(quantos);
    const cortados = await cartoes.evaluateAll(
      (l) =>
        l.filter((a) => {
          const c = a.getBoundingClientRect();
          const s = a.querySelector('.sobre')!.getBoundingClientRect();
          return s.top < c.top || s.bottom > c.bottom || s.right > c.right;
        }).length,
    );
    expect(cortados, `${quantos} eventos`).toBe(0);
    await semProblemas(page);
  }
});

test('os avisos cabem na tela, com a letra maior possível, e o recente aparece como novo', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
  await entrarComo(page, 'Direção');
  // Em pé, a página rola e a letra é fixa.
  const { width, height } = page.viewportSize()!;
  const emPe = width < height;
  const curto = 'Feira de livros no sábado.';
  // O maior texto que a janela aceita.
  const longo = 'Atenção, responsáveis: a entrada é pelo portão lateral. '.repeat(4).slice(0, 200);
  const lista = page.locator('cca-avisos-tv .lista');
  const mostrar = async (textos: string[]) => {
    await page.evaluate((lista) => {
      const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
      const dias = ['2027-03-09', '2027-03-08', '2027-03-01'];
      b.avisosTv = lista.map((texto, i) => ({
        ...{ id: i + 1, texto, inicio: dias[i], fim: '', por: 'Teste' },
      }));
      localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
    }, textos);
    await painel(page, 'avisos', 'Avisos');
    await expect(lista.locator('article')).toHaveCount(textos.length);
    await semProblemas(page);
    // Tudo à vista: na TV ninguém rola a tela.
    if (!emPe)
      expect(
        await lista.evaluate((e) => ({
          sobra: e.scrollHeight - e.clientHeight,
        })),
      ).toEqual({ sobra: 0 });
    return lista
      .locator('p')
      .first()
      .evaluate((e) => parseFloat(getComputedStyle(e).fontSize) / innerWidth);
  };
  const grande = await mostrar([curto]);
  const pequena = await mostrar([longo, longo, longo]);
  await expect(lista.getByText('Novo', { exact: true })).toHaveCount(1);
  if (emPe) return;
  expect(grande).toBeGreaterThan(pequena * 2);
  expect(pequena).toBeGreaterThan(0.012);
});

test('direção cria e remove uma forma de pontuar', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/champions');
  await page.getByRole('button', { name: 'Nova forma de pontuar' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Nome').fill('Gincana');
  await janela.getByLabel('Pontos por aluno').fill('15');
  await janela.getByRole('button', { name: 'Salvar forma de pontuar' }).click();
  const linha = page.getByRole('listitem').filter({ hasText: 'Gincana' });
  await expect(linha.getByText('+15 pontos por aluno')).toBeVisible();
  await semProblemas(page);
  await linha.getByRole('button', { name: 'Remover' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remover' }).click();
  await expect(linha).toHaveCount(0);
});

test('professor lança pontos só nas turmas dele e a TV mostra', async ({ page }) => {
  await entrarComo(page, 'Professor');
  // As três formas da escola vêm sozinhas; à mão, só as que a direção criar.
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.championsCriterios.push({ id: 9, nome: 'Gincana', pontos: 15 });
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/champions');
  // O botão fica ao lado de "Ver o painel" e abre a página de lançar.
  await expect(page.getByRole('link', { name: 'Ver o painel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nova forma de pontuar' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Lançar pontos' }).click();
  await expect(page.getByRole('heading', { name: 'Lançar pontos', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Peru/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Colômbia/ }).click();
  const gincana = page.getByRole('group', { name: /Gincana/ });
  await gincana.getByRole('button', { name: 'Gabriela Souto' }).click();
  await semProblemas(page);
  // Sair com pontos marcados pergunta antes.
  await page.getByRole('button', { name: /Jordânia/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Salvar pontos' }).click();
  await expect(page.getByText('Pontos salvos.')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar ao CCA Champions' }).click();
  await expect(
    page.locator('cca-cartao-ponto').filter({ hasText: 'Gincana' }).getByText('Gabriela Souto'),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Ver o painel' }).click();
  await expect(page.getByRole('heading', { name: 'Top 3' })).toBeVisible();
});

test('professor vê o histórico de pontos de todas as turmas', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/champions');
  const atalhos = page.getByRole('link', { name: /^Ver histórico: / });
  await expect(atalhos.first()).toBeVisible();
  const turmas = await atalhos.count();
  // No topo, como pontuar; logo abaixo, os pontos de todas as turmas.
  await expect(page.locator('main h2').nth(0)).toHaveText('Como pontuar');
  await expect(page.locator('main h2').nth(1)).toHaveText('Histórico geral: todas as turmas');
  await expect(page.getByText('+10 pontos por aluno')).toBeVisible();
  const pontos = page.locator('cca-cartao-ponto');
  await expect(pontos).toHaveCount(5);
  await page.getByRole('button', { name: 'Mostrar mais pontos' }).click();
  await expect(pontos.nth(5)).toBeVisible();
  await semProblemas(page);
  // Do histórico de uma turma e de um trimestre, um toque leva ao de todas juntas.
  await atalhos.first().click();
  const juntas = page.getByRole('button', { name: 'Todas as turmas juntas' });
  await expect(juntas).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('cca-cartao-ponto .turma')).toHaveCount(0);
  await juntas.click();
  await expect(juntas).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/champions\/historico$/);
  const nomes = page.locator('cca-cartao-ponto .turma');
  await expect(nomes.first()).toBeVisible();
  expect(new Set(await nomes.allInnerTexts()).size).toBeGreaterThan(1);
  await page.getByRole('link', { name: 'Voltar ao CCA Champions' }).click();
  await page.getByRole('link', { name: 'Filtrar o histórico' }).click();
  await expect(page.getByRole('heading', { name: 'Todas as turmas' })).toBeVisible();
  const escolha = page.getByRole('combobox', { name: 'Turma' });
  await expect(escolha.locator('option')).toHaveCount(turmas + 1);
  for (let i = 1; i <= turmas; i++) {
    const nome = (await escolha.locator('option').nth(i).innerText()).trim();
    await escolha.selectOption({ index: i });
    await expect(page.getByRole('heading', { level: 2, name: nome })).toBeVisible();
    await expect(
      page
        .getByText('Ainda não há pontos neste período.')
        .or(page.getByText(/^\+\d+$/))
        .first(),
    ).toBeVisible();
  }
  await semProblemas(page);
});

test('direção cria o acesso da TV, com senha que vale de vez', async ({ page }) => {
  await entrarComo(page, 'Direção');
  await page.goto('/usuarios');
  await page.getByRole('button', { name: 'Novo acesso de painel' }).click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('Nome do painel').fill('TV do corredor');
  await janela.getByLabel('Nome de usuário').fill('painelcorredor');
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Criar acesso' }).click();
  await comSenha(page, 'Criar acesso');
  await expect(page.getByText('Senha de TV do corredor')).toBeVisible();
  const senha = (await page.getByRole('dialog').textContent())!.match(/\w{4}-\w{4}-\w{4}/)![0];
  await page.getByRole('dialog').getByRole('button').last().click();
  await page.getByRole('link', { name: 'Abrir: TV do corredor' }).click();
  await expect(page.getByText('Este acesso não é de ninguém')).toBeVisible();
  await semProblemas(page);
  await page.context().clearCookies();
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.sessao = null;
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill('painelcorredor');
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/paineis\/tela/);
});
