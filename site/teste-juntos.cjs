// Site na raiz e sistema em /painelcolaborador, como no domínio da escola: do clique no site até o dashboard.
// Antes, na pasta frontend: npx ng build -c demonstracao --base-href /painelcolaborador/ --output-path <pasta>
// Uso: node site/teste-juntos.cjs <pasta> [pasta das fotos]
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, 'publico');
const sistema = path.join(path.resolve(process.argv[2]), 'browser');
const fotos = process.argv[3];
const BASE = '/painelcolaborador';
const TIPO = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
};
const seguranca = (pasta) =>
  fs
    .readFileSync(path.join(pasta, '_headers'), 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('  '))
    .map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]);
const cabecalhos = { [site]: seguranca(site), [sistema]: seguranca(sistema) };
const servidor = http.createServer((q, r) => {
  const nome = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  const dentro = nome === BASE || nome.startsWith(BASE + '/');
  const pasta = dentro ? sistema : site;
  let arquivo = path.join(pasta, (dentro ? nome.slice(BASE.length) : nome) || '/');
  const existe =
    arquivo.startsWith(pasta) && fs.existsSync(arquivo) && fs.statSync(arquivo).isFile();
  // Tela do sistema aberta pelo endereço recebe a página inicial dele; arquivo que falta dá 404.
  if (!existe) {
    if (path.extname(nome) || (!dentro && nome !== '/')) return r.writeHead(404).end();
    arquivo = path.join(pasta, 'index.html');
  }
  for (const [k, v] of cabecalhos[pasta]) r.setHeader(k, v);
  r.setHeader('content-type', TIPO[path.extname(arquivo).slice(1)] ?? 'application/octet-stream');
  r.end(fs.readFileSync(arquivo));
});
(async () => {
  await new Promise((f) => servidor.listen(0, f));
  const url = `http://localhost:${servidor.address().port}`;
  const b = await chromium.launch();
  const erros = [];
  await Promise.all(
    [
      [1366, 800],
      [390, 844],
    ].map(async ([width, height]) => {
      const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
      const p = await c.newPage();
      const conferir = (ok, x) => ok || erros.push(`${width}px: ${x}`);
      p.on(
        'response',
        (r) => r.status() >= 400 && erros.push(`${width}px: ${r.status()} ${r.url()}`),
      );
      p.on('pageerror', (e) => erros.push(`${width}px: ${e.message}`));
      p.on('console', (m) => m.type() === 'error' && erros.push(`${width}px: ${m.text()}`));
      try {
        await p.addInitScript(() => (localStorage.CCA_TUTORIAL_VISTO = '1'));
        await p.goto(url);
        if (width <= 1300) await p.click('#abrir-menu');
        await p.click('#menu [data-sistema]');
        await p.waitForURL(`${url}${BASE}/entrar`);
        await p.getByRole('button', { name: 'Direção', exact: true }).waitFor();
        if (fotos) await p.screenshot({ path: `${fotos}/juntos-login-${width}.png` });
        await p.getByRole('button', { name: 'Direção', exact: true }).click();
        await p.waitForURL(`${url}${BASE}/dashboard`);
        await p.locator('h1').first().waitFor();
        if (fotos) await p.waitForTimeout(1000);
        if (fotos) await p.screenshot({ path: `${fotos}/juntos-dentro-${width}.png` });
        for (const tela of ['turmas', 'champions', 'paineis', 'documentos']) {
          await p.goto(`${url}${BASE}/${tela}`);
          await p.locator('h1').first().waitFor();
          await p.waitForLoadState('networkidle');
          conferir(new URL(p.url()).pathname === `${BASE}/${tela}`, `${tela} abriu ${p.url()}`);
          const quebradas = await p.evaluate(() =>
            [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src),
          );
          conferir(!quebradas.length, `imagem não carregou: ${quebradas}`);
        }
        // Com a sessão aberta, o mesmo botão entra direto.
        await p.goto(url);
        if (width <= 1300) await p.click('#abrir-menu');
        await p.click('#menu [data-sistema]');
        await p.waitForURL(`${url}${BASE}/dashboard`);
      } catch (e) {
        erros.push(`${width}px: ${e.message.slice(0, 400)}`);
      }
      await c.close();
    }),
  );
  await b.close();
  servidor.close();
  console.log(erros.length ? [...new Set(erros)].join('\n') : 'site e sistema juntos: tudo certo');
  process.exit(erros.length ? 1 : 0);
})();
