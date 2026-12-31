// O site no motor do Safari, em tela de iPhone. Uso: node site/teste-safari.cjs [pasta da foto]
const { abrir, espera, By } = require('../frontend/safari/base.cjs');
const fs = require('fs');
const http = require('http');
const path = require('path');
const raiz = path.join(__dirname, 'publico');
const { comSom } = require('./som-de-teste.cjs');
const TIPO = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
};
const servidor = http.createServer((q, r) => {
  const nome = path.normalize(new URL(q.url, 'http://x').pathname);
  if (nome === '/__fone')
    return r
      .writeHead(200, { 'content-type': 'text/html' })
      .end(
        '<body style="margin:0"><iframe id=f src="/" style="width:390px;height:844px;border:0"></iframe>',
      );
  if (nome === '/contato.js')
    return r.writeHead(200, { 'content-type': 'text/javascript' }).end('window.CCA_CONTATO={}');
  if (nome === '/depoimentos.js')
    return r
      .writeHead(200, { 'content-type': 'text/javascript' })
      .end(
        "window.CCA_DEPOIMENTOS=[{nome:'Teste',viagem:'Londres',texto:'Primeiro texto'},{nome:'Outro',viagem:'Santiago',texto:'Segundo texto'}]",
      );
  const arquivo = path.join(raiz, nome === '/' ? 'index.html' : nome);
  if (!arquivo.startsWith(raiz) || !fs.existsSync(arquivo)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TIPO[path.extname(arquivo).slice(1)] }).end(
    arquivo.endsWith('.html') ? comSom(fs.readFileSync(arquivo, 'utf8')) : fs.readFileSync(arquivo),
  );
});
(async () => {
  await new Promise((f) => servidor.listen(4401, f));
  const { nav, fechar } = await abrir(9);
  let falha;
  const conferir = (ok, texto) => {
    if (!ok) throw Error(texto);
  };
  try {
    await nav.get('http://127.0.0.1:4401/__fone');
    await espera(1500);
    const moldura = await nav.findElement(By.css('#f'));
    if (process.argv[2])
      fs.writeFileSync(
        `${process.argv[2]}/site-iphone.png`,
        await moldura.takeScreenshot(),
        'base64',
      );
    await nav.switchTo().frame(moldura);
    // A rolagem suave ainda estaria andando quando o motor confere se o botão está na tela.
    const tocar = async (x) => {
      const e = await css(x);
      await nav.executeScript(
        'arguments[0].scrollIntoView({ block: "center", behavior: "instant" })',
        e,
      );
      await espera(100);
      const livre = await nav.executeScript(
        'const r=arguments[0].getBoundingClientRect(),q=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return arguments[0].contains(q)',
        e,
      );
      conferir(livre, `algo cobre ${x}`);
      await e.click();
    };
    const css = (x) => nav.findElement(By.css(x));
    conferir(
      await nav.executeScript('return document.documentElement.scrollWidth <= innerWidth'),
      'passa da largura',
    );
    conferir(
      await nav.executeScript(`return document.fonts.check("700 20px 'Zilla Slab'")`),
      'letra do título não carregou',
    );
    conferir(
      await nav.executeScript(
        'return [...document.querySelectorAll("#mensagem :is(input,select,textarea)")].every(e=>parseFloat(getComputedStyle(e).fontSize)>=16)',
      ),
      'campo pequeno: o iPhone daria zoom',
    );
    await css('#abrir-menu').click();
    await css('#menu a[href="#contato"]').click();
    await espera(1500);
    conferir(!(await css('#menu').isDisplayed()), 'menu não fechou');
    const topo = await nav.executeScript(
      'return document.querySelector("#contato").getBoundingClientRect().top',
    );
    conferir(topo > 0 && topo < 160, `o menu não levou ao contato: ${topo}`);
    await tocar('[data-livro="Interchange 1"]');
    await espera(300);
    conferir((await css('#nivel').getText()).includes('Nível A2'), 'janela do nível não abriu');
    if (process.argv[2])
      require('node:fs').writeFileSync(
        process.argv[2] + '/nivel-iphone.png',
        await nav.takeScreenshot(),
        'base64',
      );
    await css('#nivel-fechar').click();
    conferir(!(await css('#nivel').isDisplayed()), 'janela do nível não fechou');
    // Este motor pode não ter o decodificador de mp3 do iPhone: confere o pedido, não o som.
    await nav.executeScript(
      'window.sons=[];HTMLMediaElement.prototype.play=function(){window.sons.push(this.getAttribute("src"));return Promise.resolve()}',
    );
    for (const modo of ['natural', 'lento']) {
      await tocar(`.ouvir[data-modo="${modo}"]`);
      const src = await nav.executeScript('return window.sons.at(-1)');
      conferir(src.endsWith('-lento.mp3') === (modo === 'lento'), `som ${modo}: ${src}`);
    }
    await tocar('.nomes button:nth-child(2)');
    await espera(1500);
    conferir(
      (await css('.falas .vez').getText()).replace(/\s+/g, ' ').includes('Segundo texto Outro'),
      'o depoimento não trocou',
    );
    if (process.argv[2])
      fs.writeFileSync(
        `${process.argv[2]}/depoimento-iphone.png`,
        await nav.takeScreenshot(),
        'base64',
      );
    await tocar('#mensagem button');
    conferir(await css('#erro-nome').isDisplayed(), 'aceitou sem nome');
    await css('#nome').sendKeys('Pessoa Exemplo');
    await tocar('#mensagem button');
    conferir(
      (await css('#resposta').getText()).includes('Pessoa Exemplo'),
      'mensagem não apareceu',
    );
    // A leitura confere a página já revelada.
    await nav.executeScript(() => {
      document.querySelectorAll('.entra').forEach((e) => e.classList.add('chegou'));
      document
        .getAnimations()
        .filter((a) => a.animationName !== 'tempo' && a.effect.getTiming().iterations !== Infinity)
        .forEach((a) => a.finish());
    });
    await nav.executeScript(axe());
    const v = await nav.executeAsyncScript(
      'const f=arguments[0];axe.run().then(r=>f(r.violations.map(x=>x.id+": "+x.nodes[0].html.slice(0,120))))',
    );
    conferir(!v.length, v.join('\n'));
  } catch (e) {
    falha = e.stack || String(e);
  }
  await fechar();
  servidor.close();
  console.log(falha ?? 'site no motor do Safari: tudo certo');
  process.exit(falha ? 1 : 0);
})();
function axe() {
  return fs.readFileSync(
    path.join(__dirname, '../frontend/node_modules/axe-core/axe.min.js'),
    'utf8',
  );
}
