import { expect, Locator, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

/** Conta quantas vezes o sino tocaria: a nota mais aguda da melodia soa uma vez em cada toque. */
async function ouvir(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const w = window as unknown as { toques: number };
    w.toques = 0;
    const iniciar = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (quando?: number) {
      if (this.frequency.value === 2093) w.toques++;
      return iniciar.call(this, quando);
    };
  });
  return () => page.evaluate(() => (window as unknown as { toques: number }).toques);
}
async function sairE(page: Page, conta: 'Secretaria' | 'Professor' | 'Direção'): Promise<void> {
  await page.locator('header button.usuario').click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await entrarComo(page, conta);
}

test('professor pede a prova, a secretaria ouve, atende e ele é avisado', async ({ page }) => {
  const toques = await ouvir(page);
  await entrarComo(page, 'Professor');
  const cartao = page.locator('cca-cartao-solicitacoes');
  await expect(cartao.getByText('Precisa de uma prova impressa')).toBeVisible();
  await expect(cartao.getByRole('button', { name: /Som/ })).toHaveCount(0);
  // No dashboard do professor, a aula e os recados vêm antes das solicitações.
  const ordem = await page
    .locator('.painel-grade > div > *')
    .evaluateAll((l) => l.map((e) => e.localName));
  expect(ordem[0]).toBe('cca-proxima-aula');
  expect(ordem.indexOf('cca-cartao-solicitacoes')).toBe(3);
  await cartao.getByRole('link', { name: 'Nova solicitação' }).click();

  await page.getByRole('button', { name: 'Enviar solicitação' }).click();
  await expect(page.getByText('Escolha o livro.')).toBeVisible();
  await expect(page.getByText('Informe de 1 a 500 cópias.')).toBeVisible();
  await page.getByLabel('Livro', { exact: true }).selectOption({ label: 'Interchange 1' });
  await page.locator('.provas .tipo', { hasText: '3-4' }).first().click();
  await page.getByLabel('Quantidade de cópias').fill('12');
  await page.getByLabel('Detalhes').fill('Frente e verso, por favor.');
  await semProblemas(page);
  await page.getByRole('button', { name: 'Enviar solicitação' }).click();
  await expect(page).toHaveURL(/\/solicitacoes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Imprimir prova 3-4 · Interchange 1',
  );
  // Quem pede não ouve o próprio pedido.
  expect(await toques()).toBe(0);

  await sairE(page, 'Secretaria');
  await expect(page.getByText('Nova solicitação de Daniel Nunes.')).toBeVisible();
  await expect.poll(toques).toBe(1);
  const numeros = (onde: Locator | Page) => onde.locator('cca-numeros-solicitacoes a');
  await expect(numeros(cartao)).toHaveText(['1Pendentes', '0Em andamento', '0Realizadas']);
  await semProblemas(page);
  // Recarregar não toca de novo.
  await page.reload();
  await expect(cartao.getByText('Imprimir prova 3-4 · Interchange 1')).toBeVisible();
  await page.mouse.click(5, 5);
  expect(await toques()).toBe(0);

  await cartao.getByRole('link', { name: /Imprimir prova 3-4/ }).click();
  await expect(page.getByText('Frente e verso, por favor.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir no gerador' })).toHaveAttribute(
    'href',
    /\/gerador\?livro=\d+&prova=3-4$/,
  );
  await page.getByRole('button', { name: 'Começar a atender' }).click();
  await expect(page.getByText('começou a atender')).toBeVisible();
  await page.getByLabel('Escrever mensagem').fill('Deixo na sala dos professores.');
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(page.getByText('Deixo na sala dos professores.')).toBeVisible();
  await semProblemas(page);
  await page.getByRole('button', { name: 'Concluir' }).click();
  await expect(page.getByRole('button', { name: 'Concluir' })).toHaveCount(0);

  // Cada número abre a lista dele; tocar de novo mostra todas.
  await page.goto('/dashboard');
  await expect(numeros(cartao)).toHaveText(['0Pendentes', '0Em andamento', '1Realizadas']);
  await numeros(cartao).nth(2).click();
  await expect(page).toHaveURL(/situacao=CONCLUIDA$/);
  await expect(page.getByRole('heading', { name: 'Realizadas' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Imprimir prova 3-4/ })).toBeVisible();
  await semProblemas(page);
  await numeros(page).nth(0).click();
  await expect(page.getByText('Nenhuma solicitação aqui.')).toBeVisible();
  await numeros(page).nth(0).click();
  await expect(page.getByRole('heading', { name: 'Encerradas' })).toBeVisible();

  await sairE(page, 'Professor');
  // O professor vê só os seus pedidos, sem os números, e finaliza o que viu pronto.
  await expect(cartao.getByText('Realizada', { exact: true })).toBeVisible();
  await expect(numeros(page)).toHaveCount(0);
  await semProblemas(page);
  await page.goto('/solicitacoes?situacao=CONCLUIDA');
  await expect(page.getByRole('heading', { name: 'Em acompanhamento' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Encerradas' })).toHaveCount(0);
  await expect(numeros(page)).toHaveCount(0);
  await semProblemas(page);
  await page.getByRole('button', { name: /^Finalizar: Imprimir prova 3-4/ }).click();
  await expect(page.getByText('Solicitação finalizada.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Encerradas' })).toBeVisible();
  await expect(page.getByText('Finalizada', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Finalizar/ })).toHaveCount(0);
  await page.goto('/dashboard');
  await expect(cartao.getByText('Precisa de uma prova impressa')).toBeVisible();
  await page.goto('/notificacoes');
  await expect(
    page.getByText('Solicitação concluída: Imprimir prova 3-4 · Interchange 1'),
  ).toBeVisible();
});

test('com a página aberta, o pedido novo aparece e toca sozinho', async ({ page }) => {
  const toques = await ouvir(page);
  await entrarComo(page, 'Secretaria');
  const cartao = page.locator('cca-cartao-solicitacoes');
  await expect(cartao.getByText('Nenhuma solicitação esperando.')).toBeVisible();
  // Outra pessoa grava um pedido enquanto a secretaria está no dashboard.
  const chegar = (id: number) =>
    page.evaluate((id) => {
      const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA')!);
      const eu = b.usuarios.find((u: { cargo: string }) => u.cargo === 'SECRETARIA').colaboradorId;
      const em = new Date().toISOString();
      const pedido = { tipo: 'OUTRO', setor: 'SECRETARIA', livroId: null, prova: null };
      const resto = { paginas: '', copias: null, turmaId: null, detalhe: '', prazo: null };
      const assunto = `Projetor ${id}`;
      const quem = { id, autorId: 1, por: 'Ana', em, historico: [] };
      b.solicitacoes.push({
        ...pedido,
        ...resto,
        ...quem,
        assunto,
        urgente: true,
        situacao: 'ABERTA',
      });
      b.notificacoes.push({
        ...{ id: 9000 + id, colaboradorId: eu, tipo: 'SOLICITACAO', texto: 'SOLICITACAO_URGENTE' },
        ...{ em, lida: false, rota: `/solicitacoes/${id}`, chaves: [`solicitacao:${id}`] },
        dados: { nome: 'Ana', solicitacao: 'OUTRO', assunto, livro: '', prova: '', paginas: '' },
      });
      localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));
      window.dispatchEvent(new Event('storage'));
    }, id);
  await chegar(1);
  await expect(cartao.getByText('Projetor 1')).toBeVisible();
  await expect(page.getByText('Solicitação urgente de Ana.')).toBeVisible();
  await expect.poll(toques).toBe(1);

  await cartao.getByRole('button', { name: 'Som ligado' }).click();
  await expect(cartao.getByRole('button', { name: 'Som desligado' })).toBeVisible();
  await chegar(2);
  await expect(cartao.getByText('Projetor 2')).toBeVisible();
  // Desligar tocou uma vez, no clique; o pedido que chegou depois, não.
  expect(await toques()).toBe(2);
  await cartao.getByRole('button', { name: 'Som desligado' }).click();
  await expect(cartao.getByRole('button', { name: 'Som ligado' })).toBeVisible();
  await expect.poll(toques).toBe(3);
});

test('ao entrar, o som volta ligado e toca se houver pedido pendente', async ({ page }) => {
  const toques = await ouvir(page);
  await entrarComo(page, 'Professor');
  await page.goto('/solicitacoes/nova?livro=1&prova=1-2');
  await page.getByLabel('Quantidade de cópias').fill('5');
  await page.getByRole('button', { name: 'Enviar solicitação' }).click();
  await expect(page).toHaveURL(/\/solicitacoes\/1$/);
  await sairE(page, 'Secretaria');
  await expect.poll(toques).toBe(1);
  await page.getByRole('button', { name: 'Som ligado' }).click();
  await expect(page.getByRole('button', { name: 'Som desligado' })).toBeVisible();
  await expect.poll(toques).toBe(2);

  // O aviso já tinha tocado; mesmo assim, quem entra de novo ouve que há pedido à espera.
  await sairE(page, 'Secretaria');
  await expect(page.getByText('Há 1 solicitação pendente para você.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Som ligado' })).toBeVisible();
  await expect.poll(toques).toBe(1);
  // O mesmo sem recarregar a página entre sair e entrar.
  await page.locator('header button.usuario').click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await page.getByRole('button', { name: 'Secretaria', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Som ligado' })).toBeVisible();
  await expect.poll(toques).toBe(2);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Som ligado' })).toBeVisible();
  await page.mouse.click(5, 5);
  expect(await toques()).toBe(0);

  // Em andamento já não é pendente.
  await page.goto('/solicitacoes/1');
  await page.getByRole('button', { name: 'Começar a atender' }).click();
  await expect(page.getByText('começou a atender')).toBeVisible();
  await sairE(page, 'Secretaria');
  await expect(page.locator('cca-numeros-solicitacoes a')).toHaveText([
    ...['0Pendentes', '1Em andamento', '0Realizadas'],
  ]);
  await expect(page.getByText(/pendentes? para você/)).toHaveCount(0);
  expect(await toques()).toBe(0);
});

test('do gerador, o professor pede as páginas que marcou; e pode cancelar', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/gerador?livro=1&prova=1-2');
  await page.getByRole('link', { name: 'Pedir impressão' }).click();
  await expect(page.getByLabel('Livro', { exact: true })).toHaveValue('1');
  await expect(page.getByRole('radio', { name: '1-2', exact: true })).toBeChecked();
  await expect(page.getByText('O PDF ainda não está no sistema.')).toBeVisible();
  await page.goto('/solicitacoes/nova?livro=1&paginas=1,%203-5');
  await expect(page.getByRole('radio', { name: 'Imprimir páginas do livro' })).toBeChecked();
  await expect(page.getByRole('textbox', { name: 'Páginas' })).toHaveValue('1, 3-5');
  await page.getByLabel('Quantidade de cópias').fill('2');
  await page.getByRole('button', { name: 'Enviar solicitação' }).click();
  await page.getByRole('button', { name: 'Cancelar solicitação' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar solicitação' }).click();
  await page.getByRole('link', { name: 'Ver solicitações' }).click();
  await expect(page.getByRole('heading', { name: 'Encerradas' })).toBeVisible();
  await semProblemas(page);
});

test('a direção conta os pedidos de todos os setores', async ({ page }) => {
  await entrarComo(page, 'Professor');
  await page.goto('/solicitacoes/nova?livro=1&prova=1-2');
  await page.getByLabel('Quantidade de cópias').fill('5');
  await page.getByRole('button', { name: 'Enviar solicitação' }).click();
  await expect(page).toHaveURL(/\/solicitacoes\/1$/);
  await sairE(page, 'Direção');
  const cartao = page.locator('cca-cartao-solicitacoes');
  await expect(cartao.locator('cca-numeros-solicitacoes a')).toHaveText([
    ...['1Pendentes', '0Em andamento', '0Realizadas'],
  ]);
  await cartao.locator('cca-numeros-solicitacoes a').first().click();
  await expect(page.getByRole('link', { name: /Imprimir prova 1-2/ })).toBeVisible();
  await page.getByRole('button', { name: 'Para atender (0)' }).click();
  await expect(page.getByText('Nenhuma solicitação aqui.')).toBeVisible();
});
