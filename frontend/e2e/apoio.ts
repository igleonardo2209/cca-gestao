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

export async function semProblemas(page: Page) {
  // Espera as animações para o axe não medir contraste no meio de uma transição.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))),
  );
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual(
    [],
  );
  const sobra = await page.evaluate(() =>
    Math.max(
      ...[document.documentElement, ...document.querySelectorAll('main, main .cartao')].map(
        (e) => e.scrollWidth - e.clientWidth,
      ),
    ),
  );
  expect(sobra, 'rolagem horizontal').toBeLessThanOrEqual(0);
}
