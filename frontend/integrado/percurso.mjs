/** Entra com um cargo e abre as telas dadas, anotando pedido recusado e erro de página. */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');

const BASE = process.env.BASE ?? 'http://localhost:4400';
const SENHA = 'uma-senha-de-teste';
export const CARGOS = [
  'direcao',
  'coordenacao',
  'coordenacao_professor',
  'secretaria',
  'professor',
  'painel',
];

export async function abrir(navegador, cargo) {
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await contexto.newPage();
  const falhas = [];
  let onde = '/entrar';
  page.on('response', async (r) => {
    if (r.status() < 400 || !r.url().includes('/api/')) return;
    const rota = r.url().replace(BASE, '');
    if (onde === '/entrar' && rota === '/api/sessao') return;
    const codigo = await r.text().catch(() => '');
    falhas.push(`${cargo} ${onde}: ${r.request().method()} ${rota} ${r.status()} ${codigo}`);
  });
  page.on('pageerror', (e) => falhas.push(`${cargo} ${onde}: ERRO ${e.message.slice(0, 200)}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load'))
      falhas.push(`${cargo} ${onde}: CONSOLE ${m.text().slice(0, 250)}`);
  });
  await page.goto(`${BASE}/entrar`);
  await page
    .locator('input[autocomplete=username]')
    .fill(cargo === 'painel' ? cargo : `${cargo}@teste.local`);
  await page.locator('input[type=password]').fill(SENHA);
  await page.locator('button[type=submit]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/entrar'), { timeout: 10_000 });
  return {
    page,
    falhas,
    async ir(rota) {
      onde = rota;
      await page.goto(BASE + rota);
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => undefined);
      return page.url().replace(BASE, '');
    },
  };
}

export const iniciar = () => chromium.launch();
