/**
 * Abre as telas oficiais com um navegador de verdade e anota o que cada uma pede ao servidor, para o
 * teste de carga repetir os mesmos pedidos. Uso: BASE=... node carga/gravar.mjs saida.json
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');

const BASE = process.env.BASE ?? 'http://localhost:4600';
const SENHA = 'uma-senha-de-teste';
const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const COMUNS = ['/dashboard', '/alunos', '/turmas', '/horarios', '/calendario', '/comunicados'];
const TELAS = {
  carga1: [
    ...COMUNS,
    '/frequencia',
    '/avaliacoes',
    '/planejamento',
    '/champions',
    '/solicitacoes',
    '/thematic-class',
    '/turmas/30',
    `/frequencia/30/${HOJE}`,
    '/avaliacoes/30',
    '/avaliacoes/30/1',
    '/avaliacoes/30/boletim/29',
  ],
  carga11: [
    ...COMUNS,
    '/frequencia',
    '/avaliacoes',
    '/relatorios',
    '/alunos/em-risco',
    '/aniversariantes',
  ],
  carga15: [...COMUNS, '/usuarios', '/relatorios', '/professores', '/seguranca', '/solicitacoes'],
  carga17: [
    ...COMUNS,
    '/matriculas',
    '/documentos',
    '/alunos/responsaveis',
    '/solicitacoes',
    '/gerador',
    '/alunos/29',
  ],
};

const navegador = await chromium.launch();
const saida = {};
await Promise.all(
  Object.entries(TELAS).map(async ([conta, telas]) => {
    const page = await (
      await navegador.newContext({ viewport: { width: 1366, height: 900 } })
    ).newPage();
    let pedidos = [];
    page.on('request', (r) => {
      const u = r.url().replace(BASE, '');
      if (u.startsWith('/api/') && r.method() === 'GET' && !u.endsWith('/ao-vivo')) pedidos.push(u);
    });
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().endsWith('/api/sessao'))
        console.log('RECUSADO', conta, r.status(), r.url().replace(BASE, ''));
    });
    await page.goto(`${BASE}/entrar`);
    await page.locator('input[autocomplete=username]').fill(conta);
    await page.locator('input[type=password]').fill(SENHA);
    await page.locator('button[type=submit]').click();
    await page.waitForURL((u) => !u.pathname.startsWith('/entrar'));
    await page.waitForTimeout(4000);
    saida[conta] = { entrar: pedidos };
    for (const t of telas) {
      pedidos = [];
      // Sem recarregar a página, como quem usa o menu.
      await page.evaluate((r) => {
        history.pushState(null, '', r);
        dispatchEvent(new PopStateEvent('popstate', { state: null }));
      }, t);
      await page.waitForTimeout(3500);
      saida[conta][t] = pedidos;
    }
  }),
);
await navegador.close();
writeFileSync(process.argv[2], JSON.stringify(saida, null, 1));
for (const [c, t] of Object.entries(saida))
  console.log(
    c,
    Object.entries(t)
      .map(([r, p]) => `${r}:${p.length}`)
      .join(' '),
  );
