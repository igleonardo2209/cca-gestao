// Site no domínio e sistema em painelcolaborador.<domínio>, como na versão oficial: do clique no site até o dashboard.
// Os endereços são de mentira: o navegador recebe os arquivos daqui. Antes, na pasta frontend: npm run build:demonstracao
// Uso: node site/teste-juntos.cjs [pasta das fotos]
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, 'publico');
const sistema = path.join(__dirname, '../frontend/dist/demonstracao/browser');
const fotos = process.argv[2];
const SITE = 'https://escola.test';
const SISTEMA = 'https://painelcolaborador.escola.test';
const TIPO = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
};
const seguranca = (pasta) =>
  Object.fromEntries(
    fs
      .readFileSync(path.join(pasta, '_headers'), 'utf8')
      .split('\n')
      .filter((l) => l.startsWith('  '))
      .map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]),
  );
const cabecalhos = { [site]: seguranca(site), [sistema]: seguranca(sistema) };
const responder = (rota) => {
  const { origin, pathname } = new URL(rota.request().url());
  const pasta = { [SITE]: site, 'https://www.escola.test': site, [SISTEMA]: sistema }[origin];
  if (!pasta) return rota.abort();
  const nome = decodeURIComponent(pathname);
  let arquivo = path.join(pasta, nome);
  if (!fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    // Tela do sistema aberta pelo endereço recebe a página inicial dele; arquivo que falta dá 404.
    if (path.extname(nome) || (pasta === site && nome !== '/'))
      return rota.fulfill({ status: 404 });
    arquivo = path.join(pasta, 'index.html');
  }
  return rota.fulfill({
    headers: cabecalhos[pasta],
    contentType: TIPO[path.extname(arquivo).slice(1)] ?? 'application/octet-stream',
    body: fs.readFileSync(arquivo),
  });
};
(async () => {
  const b = await chromium.launch();
  const erros = [];
  await Promise.all(
    [
      [1366, 800],
      [390, 844],
    ].map(async ([width, height]) => {
      const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
      await c.route('**/*', responder);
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
        await p.goto(SITE);
        if (width <= 1300) await p.click('#abrir-menu');
        await p.click('#menu [data-sistema]');
        await p.waitForURL(`${SISTEMA}/entrar`);
        await p.getByRole('button', { name: 'Direção', exact: true }).waitFor();
        if (fotos) await p.screenshot({ path: `${fotos}/juntos-login-${width}.png` });
        await p.getByRole('button', { name: 'Direção', exact: true }).click();
        await p.waitForURL(`${SISTEMA}/dashboard`);
        await p.locator('h1').first().waitFor();
        if (fotos) await p.waitForTimeout(1000);
        if (fotos) await p.screenshot({ path: `${fotos}/juntos-dentro-${width}.png` });
        for (const tela of ['turmas', 'champions', 'paineis', 'documentos']) {
          await p.goto(`${SISTEMA}/${tela}`);
          await p.locator('h1').first().waitFor();
          await p.waitForLoadState('networkidle');
          conferir(new URL(p.url()).pathname === `/${tela}`, `${tela} abriu ${p.url()}`);
          const quebradas = await p.evaluate(() =>
            [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src),
          );
          conferir(!quebradas.length, `imagem não carregou: ${quebradas}`);
        }
        // Com a sessão aberta, o mesmo botão entra direto.
        await p.goto('https://www.escola.test');
        if (width <= 1300) await p.click('#abrir-menu');
        await p.click('#menu [data-sistema]');
        await p.waitForURL(`${SISTEMA}/dashboard`);
      } catch (e) {
        erros.push(`${width}px: ${e.message.slice(0, 400)}`);
      }
      await c.close();
    }),
  );
  await b.close();
  // O endereço do sistema acompanha o do site, e no endereço provisório não há botão que leve a lugar nenhum.
  for (const [hostname, certo] of [
    ['escola.test', SISTEMA],
    ['www.escola.test', SISTEMA],
    ['cca-site.exemplo.workers.dev', ''],
  ]) {
    const w = { window: {}, location: { hostname } };
    require('vm').runInNewContext(fs.readFileSync(path.join(site, 'contato.js'), 'utf8'), w);
    if (w.window.CCA_CONTATO.sistema !== certo) erros.push(`sistema em ${hostname}`);
  }
  console.log(erros.length ? [...new Set(erros)].join('\n') : 'site e sistema juntos: tudo certo');
  process.exit(erros.length ? 1 : 0);
})();
