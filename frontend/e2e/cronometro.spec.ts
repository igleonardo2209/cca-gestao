import { expect, Locator, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

type ComSons = Window & { sons: string[] };
/** O relógio do teste anda sozinho: aceita alguns segundos a menos que `segundos`. */
const perto = (segundos: number) =>
  new RegExp(
    `^(${Array.from({ length: 9 }, (_, i) => segundos - i)
      .map((s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
      .join('|')})$`,
  );
const sons = (page: Page) => page.evaluate(() => (window as unknown as ComSons).sons);

/** O relógio, os números e os botões inteiros dentro da tela, sem um cobrir o outro. */
async function tudoAVista(page: Page, tela: Locator) {
  const { width, height } = page.viewportSize()!;
  const partes = [tela.getByRole('timer'), tela.locator('.relogio'), tela.locator('.botoes')];
  const caixas = await Promise.all(partes.map(async (p) => (await p.boundingBox())!));
  for (const c of [...caixas, (await tela.getByRole('button').last().boundingBox())!]) {
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.y).toBeGreaterThanOrEqual(0);
    expect(c.x + c.width).toBeLessThanOrEqual(width);
    expect(c.y + c.height).toBeLessThanOrEqual(height);
  }
  const [tempo, relogio, botoes] = caixas;
  expect(tempo.width).toBeLessThan(relogio.width * 0.82);
  const separados = relogio.y + relogio.height <= botoes.y || relogio.x + relogio.width <= botoes.x;
  expect(separados).toBe(true);
}

test.beforeEach(async ({ page }) => {
  // Anota os sons marcados e cancelados: o navegador do teste não tem alto-falante.
  await page.addInitScript(() => {
    const w = window as unknown as ComSons;
    w.sons = [];
    const { start, stop } = OscillatorNode.prototype;
    OscillatorNode.prototype.start = function (em = 0) {
      if (this.frequency.value === 988)
        w.sons.push(`em ${Math.round(em - this.context.currentTime)}`);
      start.call(this, em);
    };
    OscillatorNode.prototype.stop = function (em?: number) {
      if (this.frequency.value === 988 && em === undefined) w.sons.push('parou');
      stop.call(this, em);
    };
  });
  await page.clock.install({ time: new Date('2027-03-10T14:10:00') });
  await entrarComo(page, 'Professor');
  await page.goto('/frequencia/1/2027-03-10');
  await page.getByRole('button', { name: 'Marcar todos como presentes' }).click();
  await page.getByRole('button', { name: 'Cronômetro' }).click();
});

test('conta em tela cheia, toca o alarme no fim e volta para a aula como estava', async ({
  page,
}) => {
  // O anel anda sem parar, e a conferência de acessibilidade espera as animações acabarem.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const janela = page.getByRole('dialog', { name: 'Cronômetro' });
  await semProblemas(page);
  await janela.getByRole('button', { name: 'Intervalo' }).click();
  await janela.getByRole('button', { name: '5 min', exact: true }).click();
  await janela.getByRole('button', { name: 'Iniciar cronômetro' }).click();

  const tela = page.getByRole('dialog', { name: 'Intervalo' });
  const tempo = tela.getByRole('timer');
  await expect(tempo).toHaveText(perto(300));
  // O alarme já fica marcado para daqui a cinco minutos.
  expect(await sons(page)).toEqual(['em 300']);
  const caixa = (await tela.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  expect(caixa).toMatchObject({ x: 0, y: 0 });
  expect(caixa.width).toBeGreaterThanOrEqual(width);
  expect(caixa.height).toBeGreaterThanOrEqual(height);
  await tudoAVista(page, tela);
  await expect(tela.getByText('Termina às 14:15')).toBeVisible();
  await semProblemas(page);

  await expect(tela.getByRole('button', { name: 'Pausar' })).toBeFocused();
  await page.clock.fastForward(60_000);
  await expect(tempo).toHaveText(perto(240));
  await tela.getByRole('button', { name: 'Pausar' }).click();
  await expect(tela.getByText('Pausado')).toBeVisible();
  const parado = (await tempo.textContent())!;
  await page.clock.fastForward(60_000);
  await expect(tempo).toHaveText(parado);
  await tela.getByRole('button', { name: '1 minuto' }).click();
  await expect(tempo).toHaveText(perto(300));
  await tela.getByRole('button', { name: 'Continuar' }).click();
  // Esc não encerra a contagem.
  await page.keyboard.press('Escape');
  await page.clock.fastForward(250_000);
  await expect(tempo).toHaveText(perto(50));
  await expect(tela.locator('.tela')).toHaveClass(/final/);
  await semProblemas(page);

  await page.clock.fastForward(50_000);
  await expect(tela.getByText('Tempo esgotado!')).toBeVisible();
  await expect(tempo).toHaveText('0:00');
  await tela.getByRole('button', { name: 'Parar o alarme' }).click();
  expect((await sons(page)).at(-1)).toBe('parou');
  await expect(tela.getByRole('button', { name: 'Parar o alarme' })).toHaveCount(0);
  await semProblemas(page);
  await tela.getByRole('button', { name: 'Recomeçar' }).click();
  await expect(tempo).toHaveText(perto(300));
  await tela.getByRole('button', { name: 'Fechar' }).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await sons(page)).at(-1)).toBe('parou');
  // A chamada que estava sendo feita continua lá.
  const aluno = page.getByRole('group', { name: 'Gabriela Souto' });
  await expect(aluno.getByLabel('Presente')).toBeChecked();
});

test('tempo livre, limites e contagem de mais de uma hora', async ({ page }) => {
  const janela = page.getByRole('dialog', { name: 'Cronômetro' });
  const iniciar = janela.getByRole('button', { name: 'Iniciar cronômetro' });
  const [minutos, segundos] = ['Minutos', 'Segundos'].map((n) => janela.getByLabel(n));
  await janela.getByRole('button', { name: 'Ouvir o alarme' }).click();
  expect(await sons(page)).toEqual(['em 0']);
  await minutos.fill('0');
  await expect(iniciar).toBeDisabled();
  await minutos.fill('181');
  await expect(iniciar).toBeDisabled();
  await minutos.fill('90');
  await segundos.fill('30');
  await iniciar.click();
  const tela = page.getByRole('dialog', { name: 'Cronômetro' }).last();
  await expect(tela.getByRole('timer')).toHaveText(/^1:30:[23]\d$/);
  await tudoAVista(page, tela);
});

test('sem ninguém por perto, o alarme para sozinho', async ({ page }) => {
  await page.getByLabel('Minutos').fill('0');
  await page.getByLabel('Segundos').fill('5');
  await page.getByRole('button', { name: 'Iniciar cronômetro' }).click();
  const parar = page.getByRole('button', { name: 'Parar o alarme' });
  // Adiantar antes de a contagem começar não contaria.
  await expect(page.getByRole('timer')).toHaveText(/^0:0[1-5]$/);
  await page.clock.fastForward(6_000);
  await expect(parar).toBeVisible();
  await page.clock.fastForward(30_000);
  await expect(parar).toHaveCount(0);
  await expect(page.getByText('Tempo esgotado!')).toBeVisible();
});

test('a sessão não vence no meio da contagem', async ({ page }) => {
  // A direção pode encerrar a sessão parada em 10 minutos, menos que um intervalo.
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    b.configuracao.seguranca.sessaoMinutos = 10;
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/frequencia/1/2027-03-10');
  await page.getByRole('button', { name: 'Cronômetro' }).click();
  await page.getByRole('button', { name: '15 min', exact: true }).click();
  await page.getByRole('button', { name: 'Iniciar cronômetro' }).click();
  await expect(page.getByRole('timer')).toHaveText(perto(900));
  // Em partes, para os pedidos que a página faz sozinha terem tempo de responder.
  for (let m = 0; m < 28; m++) {
    await page.clock.fastForward(30_000);
    await page.waitForTimeout(50);
  }
  await expect(page.getByRole('timer')).toHaveText(perto(60));
  await expect(page).toHaveURL(/frequencia\/1/);
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('heading', { name: 'Chamada' })).toBeVisible();
});

test('no celular deitado, tudo continua à vista', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.getByRole('button', { name: '30 min', exact: true }).click();
  await page.getByRole('button', { name: 'Iniciar cronômetro' }).click();
  const tela = page.getByRole('dialog', { name: 'Cronômetro' }).last();
  await expect(tela.getByRole('timer')).toHaveText(perto(1800));
  await tudoAVista(page, tela);
});
