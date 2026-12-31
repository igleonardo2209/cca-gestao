import { Browser, expect, Page } from '@playwright/test';

export type Cargo =
  | 'direcao'
  | 'administrador'
  | 'coordenacao'
  | 'coordenacao_professor'
  | 'secretaria'
  | 'professor'
  | 'painel';

/** Cada cargo no próprio navegador, como em computadores diferentes. Pedido recusado é falha. */
export const entrar = (navegador: Browser, cargo: Cargo): Promise<Page> =>
  entrarCom(navegador, cargo === 'painel' ? cargo : `${cargo}@teste.local`, 'uma-senha-de-teste');

export async function entrarCom(navegador: Browser, conta: string, senha: string): Promise<Page> {
  const page = await (await navegador.newContext()).newPage();
  await page.goto('/entrar');
  await page.locator('input[autocomplete=username]').fill(conta);
  await page.locator('input[type=password]').fill(senha);
  await page.locator('button[type=submit]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/entrar'));
  page.on('response', async (r) => {
    if (r.status() < 400 || !r.url().includes('/api/')) return;
    const corpo = await r.text().catch(() => '');
    recusados.push(`${conta}: ${r.request().method()} ${r.url()} ${r.status()} ${corpo}`);
  });
  page.on('pageerror', (e) => recusados.push(`${conta}: ${e.message}`));
  // A tela não pode depender de nada que a proteção da produção barra (integrado/cabecalhos.json).
  page.on('console', (m) => {
    if (m.text().startsWith('CSP ')) recusados.push(`${conta}: ${m.text()}`);
  });
  return page;
}

const recusados: string[] = [];
/** @param esperada recusa que faz parte do caminho, como o aviso de conflito de horário */
export function semRecusas(esperada?: string): void {
  const todas = recusados.splice(0);
  expect(todas.filter((r) => !esperada || !r.includes(esperada))).toEqual([]);
}

/** O sino de quem ficou de um teste continuaria perguntando durante o seguinte. */
export const fecharTudo = async (navegador: Browser): Promise<void> => {
  await Promise.all(navegador.contexts().map((c) => c.close()));
};

/** Hoje, no horário da escola, no formato do sistema. */
export const hoje = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
