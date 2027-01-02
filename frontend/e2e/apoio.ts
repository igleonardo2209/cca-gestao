import AxeBuilder from '@axe-core/playwright';
import { expect, Page } from '@playwright/test';

/** O título do dashboard muda com a hora. */
export const SAUDACAO = /^(Bom dia|Boa tarde|Boa noite), /;

export async function entrarComo(
  page: Page,
  cargo: 'Direção' | 'Coordenação' | 'Secretaria' | 'Professor',
) {
  await page.goto('/entrar');
  await page.getByRole('button', { name: cargo, exact: true }).click();
  await expect(page.getByRole('heading', { name: SAUDACAO })).toBeVisible();
}

/** O que o axe encontrou, e se algo começou a se mexer enquanto ele media. */
async function medir(page: Page) {
  // Espera as animações para o axe não medir contraste no meio de uma transição.
  // Confere de novo no quadro seguinte: um aviso pode começar a surgir depois da primeira espera.
  await page.evaluate(async () => {
    const quadro = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const emCurso = () => document.getAnimations().filter((a) => a.playState === 'running');
    do {
      await Promise.all(emCurso().map((a) => a.finished.catch(() => null)));
      await quadro();
    } while (emCurso().length);
    const w = window as unknown as { mexeu: number };
    w.mexeu = 0;
    for (const e of ['transitionrun', 'animationstart'])
      document.addEventListener(e, () => w.mexeu++, { capture: true, once: true });
  });
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return {
    falhas: r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`),
    mexeu: await page.evaluate(() => (window as unknown as { mexeu: number }).mexeu > 0),
  };
}

export async function semProblemas(page: Page) {
  let m = await medir(page);
  // Um aviso que some no meio da medição fica sem contraste por um instante. Parado, não há desculpa.
  for (let vez = 0; m.falhas.length && m.mexeu && vez < 3; vez++) m = await medir(page);
  expect(m.falhas).toEqual([]);
  const sobra = await page.evaluate(() =>
    Math.max(
      ...[document.documentElement, ...document.querySelectorAll('main, main .cartao')].map(
        (e) => e.scrollWidth - e.clientWidth,
      ),
    ),
  );
  expect(sobra, 'rolagem horizontal').toBeLessThanOrEqual(0);
}

/** A janela que pede a senha de quem está fazendo. */
export async function comSenha(page: Page, botao: string, senha = 'demo-cca-2027') {
  const janela = page.getByRole('dialog').filter({ has: page.getByLabel('Confirme sua senha') });
  await janela.getByLabel('Confirme sua senha').fill(senha);
  await janela.getByRole('button', { name: botao }).click();
}
