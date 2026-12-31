import { Browser, expect, Page } from '@playwright/test';

export type Cargo =
  'direcao' | 'coordenacao' | 'coordenacao_professor' | 'secretaria' | 'professor' | 'painel';

/** Cada cargo no próprio navegador, como em computadores diferentes. Pedido recusado é falha. */
export async function entrar(navegador: Browser, cargo: Cargo): Promise<Page> {
  const page = await (await navegador.newContext()).newPage();
  await page.goto('/entrar');
  await page
    .locator('input[autocomplete=username]')
    .fill(cargo === 'painel' ? cargo : `${cargo}@teste.local`);
  await page.locator('input[type=password]').fill('uma-senha-de-teste');
  await page.locator('button[type=submit]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/entrar'));
  page.on('response', async (r) => {
    if (r.status() < 400 || !r.url().includes('/api/')) return;
    const corpo = await r.text().catch(() => '');
    recusados.push(`${cargo}: ${r.request().method()} ${r.url()} ${r.status()} ${corpo}`);
  });
  page.on('pageerror', (e) => recusados.push(`${cargo}: ${e.message}`));
  return page;
}

const recusados: string[] = [];
export function semRecusas(): void {
  expect(recusados.splice(0)).toEqual([]);
}

/** Hoje, no horário da escola, no formato do sistema. */
export const hoje = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
