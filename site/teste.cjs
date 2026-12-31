// Confere o site em três tamanhos. Uso: node site/teste.cjs [pasta das fotos] [contato.js de prévia]
// Com a pasta, só fotografa
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, 'publico');
const fotos = process.argv[2];
const { SOM, comSom } = require('./som-de-teste.cjs');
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
const csp = /Content-Security-Policy: (.*)/.exec(
  fs.readFileSync(path.join(raiz, '_headers'), 'utf8'),
)[1];
const servidor = http.createServer((q, r) => {
  const nome = path.normalize(new URL(q.url, 'http://x').pathname);
  const arquivo = path.join(raiz, nome === '/' ? 'index.html' : nome);
  if (SOM[nome]) return r.writeHead(200, { 'content-type': 'audio/wav' }).end(SOM[nome]);
  if (!arquivo.startsWith(raiz) || !fs.existsSync(arquivo)) return r.writeHead(404).end();
  r.writeHead(200, {
    'content-type': TIPO[path.extname(arquivo).slice(1)],
    'content-security-policy': csp,
  });
  r.end(fs.readFileSync(arquivo));
});
const erros = [];
const conferir = (ok, texto) => ok || erros.push(texto);
(async () => {
  await new Promise((f) => servidor.listen(0, f));
  const url = `http://localhost:${servidor.address().port}/`;
  const b = await chromium.launch();
  await Promise.all(
    [
      [1366, 800],
      [1301, 800],
      [1300, 800],
      [768, 1024],
      [360, 740],
    ].map(async ([width, height]) => {
      const t = `${width}px: `;
      const ctx = await b.newContext({
        viewport: { width, height },
        bypassCSP: false,
        deviceScaleFactor: fotos ? 2 : 1,
      });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => erros.push(t + e.message));
      p.on('console', (m) => m.type() === 'error' && erros.push(t + m.text()));
      p.on('response', (r) => r.status() >= 400 && erros.push(t + r.url()));
      const previa = process.argv[3];
      if (fotos && previa)
        await ctx.route('**/contato.js', (r) =>
          r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(previa, 'utf8') }),
        );
      if (!fotos)
        await ctx.route('**/contato.js', (r) =>
          r.fulfill({ contentType: 'text/javascript', body: 'window.CCA_CONTATO={}' }),
        );
      await p.goto(url);
      await p.evaluate(() => document.fonts.ready);
      if (fotos) await p.waitForTimeout(3800);
      if (fotos) {
        await p.screenshot({ path: `${fotos}/site-${width}.png` });
        for (const i of await p.locator('img:visible').all()) await i.scrollIntoViewIfNeeded();
        await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await p.screenshot({ path: `${fotos}/site-${width}-todo.png`, fullPage: true });
      }
      if (fotos) return ctx.close();
      // Com a proteção do site ligada, o navegador precisa aceitar áudio; e toda frase com botão tem os dois arquivos.
      const abriu = await p.evaluate(
        () =>
          new Promise((ok) => {
            const a = new Audio('som/teste.mp3');
            a.onloadedmetadata = () => ok(true);
            a.onerror = () => ok(false);
          }),
      );
      conferir(abriu, t + 'a proteção do site barrou o áudio');
      conferir(
        await p.locator('.foto img, .abroad-ponte, .escola img').evaluateAll(async (l) => {
          for (const i of l) i.loading = 'eager';
          await Promise.all(l.map((i) => i.decode()));
          // A medida escrita na página precisa ser a do arquivo, senão o menu para no lugar errado.
          return (
            l.length === 11 &&
            l.every(
              (i) =>
                i.naturalWidth === +i.getAttribute('width') &&
                i.naturalHeight === +i.getAttribute('height') &&
                i.alt,
            )
          );
        }),
        t + 'foto da escola ou do intercâmbio faltando ou com medida errada',
      );
      await p.getByRole('button', { name: /Recepção/ }).click();
      await p.waitForTimeout(900);
      conferir(
        await p.locator('.passeio li').evaluateAll((l) => {
          const w = l.map((x) => x.getBoundingClientRect().width);
          const abertos = l.filter((x) => x.querySelector('[aria-pressed="true"]'));
          return (
            abertos.length === 1 && abertos[0] === l[3] && (innerWidth <= 720 || w[3] > 3 * w[0])
          );
        }),
        t + 'o passeio não abriu o ambiente tocado',
      );
      // Sem depoimento, a parte não aparece; com depoimento, o texto entra como texto.
      conferir(
        (await p.locator('#depoimentos').isVisible()) ===
          (await p.evaluate(() => window.CCA_DEPOIMENTOS.length > 0)),
        t + 'parte dos depoimentos não acompanha o arquivo',
      );
      const outra = await ctx.newPage();
      outra.on('pageerror', (e) => erros.push(t + e.message));
      outra.on('console', (m) => m.type() === 'error' && erros.push(t + m.text()));
      await outra.route('**/depoimentos.js', (r) =>
        r.fulfill({
          contentType: 'text/javascript',
          body: "window.CCA_DEPOIMENTOS=[{nome:'Teste',viagem:'Londres',texto:'<b>Texto</b> de teste'},{nome:'Outro',viagem:'Santiago',texto:'Segundo texto'}]",
        }),
      );
      await outra.goto(url);
      const vez = async () =>
        (await outra.locator('.falas .vez').innerText()).replace(/\s+/g, ' ').trim();
      const foto = () => outra.locator('.palco-foto .vez').getAttribute('data-foto');
      conferir(
        (await vez()) === '<b>Texto</b> de teste Teste Londres',
        t + 'depoimento não apareceu como foi escrito',
      );
      await outra.locator('#depoimentos').scrollIntoViewIfNeeded();
      const barra = () =>
        outra
          .locator('.nomes .vez i')
          .evaluate((e) => e.getAnimations().map((a) => a.playState)[0]);
      await outra.locator('.palco-texto').scrollIntoViewIfNeeded();
      await outra.waitForFunction(() => document.querySelector('.na-tela'));
      conferir((await barra()) === 'running', t + 'os depoimentos não andam sozinhos');
      // Adianta o relógio da barra em vez de esperar os segundos dela.
      await outra
        .locator('.nomes .vez i')
        .evaluate((e) => e.getAnimations().forEach((a) => a.finish()));
      await outra.waitForFunction(() =>
        document.querySelector('.falas li:nth-child(2)').classList.contains('vez'),
      );
      conferir((await foto()) === 'santiago-certificado', t + 'a foto não acompanhou a viagem');
      await outra.getByRole('button', { name: 'Teste' }).click();
      conferir((await vez()).endsWith('Teste Londres'), t + 'o nome não abriu o depoimento');
      conferir(
        !(await barra()) && (await outra.locator('.pausa').innerText()) === 'Continuar',
        t + 'escolher um depoimento não parou a troca',
      );
      await outra.waitForTimeout(1200);
      conferir(
        await outra.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        t + 'depoimentos passam da largura',
      );
      await outra.emulateMedia({ reducedMotion: 'reduce' });
      await outra.reload();
      conferir(
        !(await outra.locator('.pausa').isVisible()) &&
          !(await outra.locator('.entra').count()) &&
          !(await barra()),
        t + 'movimento para quem pediu para reduzir',
      );
      await outra.close();
      const sons = await p.locator('.ouvir').evaluateAll((l) => l.map((b) => b.dataset.som));
      conferir(
        sons.length === (await p.locator('.frases [data-som$=".mp3"]').count()) &&
          sons.every((x) => fs.existsSync(path.join(raiz, x))),
        t + 'frase com botão e sem gravação',
      );
      conferir(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        t + 'passa da largura',
      );
      conferir(
        await p.evaluate(() =>
          [...document.querySelectorAll('a[href^="#"]')].every((a) =>
            document.querySelector(a.getAttribute('href')),
          ),
        ),
        t + 'link sem destino',
      );
      const cabe = await p.evaluate(() => {
        const caixa = (x) => document.querySelector(x).getBoundingClientRect();
        const logo = caixa('.topo .logo');
        const camada = (x) => Number(getComputedStyle(document.querySelector(x)).zIndex);
        const vizinhos = [...document.querySelectorAll('#menu a, #abrir-menu')]
          .map((x) => x.getBoundingClientRect())
          .filter((r) => r.width);
        return (
          Math.abs((logo.left + logo.right) / 2 - document.documentElement.clientWidth / 2) < 1 &&
          vizinhos.every(
            (r) => (r.right <= logo.left - 8 || r.left >= logo.right + 8) && r.right <= innerWidth,
          ) &&
          caixa('.curva').bottom <= 126 &&
          // O fundo da curva não pode cobrir as palavras do menu.
          (innerWidth <= 1300 || camada('#menu') > camada('.curva'))
        );
      });
      conferir(cabe, t + 'cabeçalho apertado ou alto demais');
      if (width <= 1300) {
        await p.click('#abrir-menu');
        conferir(
          await p.evaluate(() => {
            const r = document.querySelector('#menu').getBoundingClientRect();
            return [
              [r.left + 4, r.top + 4],
              [r.right - 4, r.bottom - 4],
            ].every(([x, y]) => document.elementFromPoint(x, y)?.closest('#menu'));
          }),
          t + 'menu aberto não ocupa a caixa toda',
        );
        await p.click('#menu a[href="#cursos"]');
        conferir(!(await p.locator('#menu').isVisible()), t + 'menu não fechou');
      }
      conferir(
        !(await p.locator('#entrar').isVisible()) && (await p.locator('#sem-sistema').isVisible()),
        t + 'botão do sistema sem endereço',
      );
      conferir(
        (await p.locator('#secretaria').isVisible()) &&
          !(await p.locator('#entrar-aluno').isVisible()),
        t + 'painel do aluno sem endereço',
      );
      await p.click('#mensagem button');
      conferir(await p.locator('#erro-nome').isVisible(), t + 'aceitou sem nome');
      await p.fill('#nome', 'Pessoa Exemplo');
      await p.selectOption('#idioma', 'espanhol');
      await p.click('#mensagem button');
      conferir(
        (await p.locator('#resposta').innerText()).includes('curso de espanhol para mim'),
        t + 'mensagem errada',
      );
      await ctx.close();
      // Com o WhatsApp informado, o aviso daquele campo some e a conversa abre com o texto.
      const c2 = await b.newContext({ viewport: { width, height }, bypassCSP: true });
      const q = await c2.newPage();
      await c2.route(url, async (r) => {
        const resposta = await r.fetch();
        await r.fulfill({ response: resposta, body: comSom(await resposta.text()) });
      });
      await c2.route('**/contato.js', (r) =>
        r.fulfill({
          contentType: 'text/javascript',
          body: `window.CCA_CONTATO={whatsapp:'5511955550123',telefone:'(11) 5555-0123',email:'a@exemplo.com',endereco:'Rua Exemplo, 1',horario:[{nome:'Segunda',dias:[1],turnos:[['08:30','12:00'],['14:00','20:00']]},{nome:'Domingo',dias:[0],turnos:[]}],instagram:'exemplo',sistema:'https://sistema.exemplo.com/entrar',aluno:'https://aluno.exemplo.com'}`,
        }),
      );
      await c2.route('https://wa.me/**', (r) => r.fulfill({ body: 'ok' }));
      await q.goto(url);
      conferir(!(await q.locator('#previa').isVisible()), t + 'aviso com tudo preenchido');
      conferir((await q.locator('#dados-contato a').count()) === 4, t + 'faltou contato');
      await q.fill('#nome', 'Ana & Bia');
      conferir(
        (await q.locator('#menu [data-aluno]').getAttribute('href')) ===
          'https://aluno.exemplo.com' &&
          (await q.locator('#entrar-aluno').isVisible()) &&
          !(await q.locator('#sem-aluno').isVisible()),
        t + 'painel do aluno com endereço',
      );
      conferir(
        (await q.locator('#onde-mapa').getAttribute('href')).endsWith('Rua%20Exemplo%2C%201') &&
          (await q.locator('#horas tr').count()) === 2,
        t + 'onde estamos',
      );
      await q.addScriptTag({
        path: require.resolve('axe-core', { paths: [path.join(__dirname, '../frontend')] }),
      });
      // Cada livro abre a janela com o próprio nome e nível.
      for (const b of await q.locator('[data-livro]').all()) {
        const livro = await b.getAttribute('data-livro');
        await b.click();
        const certo = await q.evaluate((l) => {
          const x = (s) => [...document.querySelectorAll('#nivel ' + s)];
          const seus = window.CCA_NIVEIS.livros[l];
          return (
            x('h2')[0].textContent === l &&
            x('.este')
              .map((e) => e.textContent)
              .join() === seus.join() &&
            x('ul').length === seus.length &&
            // O nível escrito no livro é o mesmo da janela.
            [seus.join(' a '), undefined].includes(
              document.querySelector(`[data-livro="${l}"] small`)?.textContent,
            ) &&
            (l.startsWith('Espacio') || document.querySelector(`[data-livro="${l}"] small`)) &&
            decodeURIComponent(x('a')[0].href).includes(l) &&
            document.querySelector('#nivel').scrollWidth <=
              document.querySelector('#nivel').clientWidth
          );
        }, livro);
        conferir(certo, `${t}nível de ${livro}`);
        if (livro === 'Guess What I') {
          await q.waitForTimeout(600);
          const erros = await q.evaluate(async () =>
            (await window.axe?.run('#nivel'))?.violations.map((v) => v.id),
          );
          conferir(erros && !erros.length, `${t}janela do nível: ${erros}`);
        }
        await q.keyboard.press('Escape');
        conferir(!(await q.locator('#nivel').isVisible()), t + 'janela do nível não fechou');
      }
      conferir((await q.locator('[data-livro]').count()) === 20, t + 'faltam livros');
      // Segunda-feira, 4/1/2027, em Brasília (UTC-3).
      const horas = {
        '11:29': 'Fechado agora',
        '11:30': 'Aberto agora, até 12:00',
        '15:00': 'Fechado agora',
        '22:59': 'Aberto agora, até 20:00',
        '23:00': 'Fechado agora',
      };
      for (const [utc, certo] of Object.entries(horas))
        conferir(
          (await q.evaluate(
            (d) => window.CCA_ABERTO(window.CCA_CONTATO.horario, new Date(d)),
            `2027-01-04T${utc}:00Z`,
          )) === certo,
          `${t}horário ${utc}`,
        );
      const links = await q.locator('[data-sistema]').evaluateAll((l) => l.map((a) => a.href));
      conferir(
        links.length === 2 && links.every((x) => x === 'https://sistema.exemplo.com/entrar'),
        t + 'link do sistema',
      );
      conferir(!(await q.locator('#sem-sistema').isVisible()), t + 'diz que falta o sistema');
      const curso = (x) => window.CCA_CURSO(x).nome;
      const sugere = (quem, idioma, antes) => q.evaluate(curso, { quem, idioma, antes });
      const casos = [
        ['adulto', 'ingles', 'nunca', 'Interchange Intro'],
        ['adulto', 'ingles', 'converso', 'Interchange ou Passages'],
        ['pequena', 'ingles', 'nunca', 'Pippa and Pop'],
        ['crianca', 'ingles', 'pouco', 'Guess What'],
        ['maior', 'ingles', 'nunca', 'Global Changer'],
        ['adulto', 'espanhol', 'nunca', 'Espacio Joven A1'],
        ['pequena', 'espanhol', 'nunca', 'Espanhol'],
      ];
      for (const [a, b2, c3, nome] of casos)
        conferir((await sugere(a, b2, c3)) === nome, `${t}sugestão ${a} ${b2} ${c3}`);
      await q.getByRole('radio', { name: 'Espanhol' }).check();
      conferir(
        (await q.locator('#res-nome').innerText()) === 'Espacio Joven A1',
        t + 'escolha não mudou o curso',
      );
      conferir(
        decodeURIComponent(await q.locator('#res-link').getAttribute('href')).includes(
          'Espacio Joven A1',
        ),
        t + 'mensagem do curso',
      );
      conferir(await q.locator('#flutuante').isVisible(), t + 'botão flutuante');
      const whats = await q
        .locator('[data-whats]')
        .evaluateAll((l) => l.every((a) => a.href.startsWith('https://wa.me/5511955550123?text=')));
      conferir(whats, t + 'botão sem WhatsApp');
      // Cada botão toca o próprio arquivo, avisa quando termina, e tocar de novo para.
      await q.evaluate(() => {
        const tocar = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          window.som = this.getAttribute('src');
          this.addEventListener('ended', () => (window.terminou = this.duration), { once: true });
          return tocar.call(this);
        };
      });
      const botoes = await q.locator('.ouvir').all();
      conferir(botoes.length === 4, t + 'botões de ouvir: ' + botoes.length);
      const duracao = [];
      for (const [i, botao] of botoes.entries()) {
        await q.evaluate(() => (window.terminou = 0));
        await botao.click();
        conferir((await botao.getAttribute('aria-pressed')) === 'true', t + 'não mostra que toca');
        // No primeiro tamanho todas tocam até o fim; nos outros bastam as duas primeiras.
        if (width === 1366 || i < 2) {
          await q.waitForFunction(() => window.terminou > 0.5, null, { timeout: 8000 });
          duracao[i] = await q.evaluate(() => window.terminou);
          if (i % 2) conferir(duracao[i] > duracao[i - 1] * 1.1, t + 'o lento não é mais lento');
        } else await botao.click();
        conferir((await botao.getAttribute('aria-pressed')) === 'false', t + 'não parou');
        conferir(
          (await q.evaluate(() => window.som)) === (await botao.getAttribute('data-som')),
          t + 'som trocado',
        );
      }
      await q.route('**/som/**', (r) => r.abort());
      await botoes[2].click();
      await q.locator('#sem-som').waitFor({ timeout: 3000 });
      await q.unroute('**/som/**');
      await q.evaluate(() =>
        document.querySelector('#aulas').scrollIntoView({ behavior: 'instant' }),
      );
      // O destaque muda no evento de rolagem, que vem um quadro depois.
      await q
        .waitForFunction(
          () =>
            document.querySelector('.topo').classList.contains('rolou') &&
            document.querySelector('#menu [aria-current]')?.textContent.trim() === 'Aulas',
          null,
          { timeout: 3000 },
        )
        .catch(() => {});
      conferir(
        (await q
          .locator('#menu [aria-current]')
          .evaluateAll((l) => l.map((x) => x.textContent.trim()).join())) === 'Aulas',
        t + 'menu não marca a parte',
      );
      conferir(
        await q.evaluate(
          () =>
            document.querySelector('#aulas h2').getBoundingClientRect().top >
            document.querySelector('.topo').getBoundingClientRect().bottom,
        ),
        t + 'cabeçalho cobre o título',
      );
      const [nova] = await Promise.all([c2.waitForEvent('page'), q.click('#mensagem button')]);
      await nova.waitForURL(/wa\.me/);
      conferir(
        new URL(nova.url()).searchParams.get('text').startsWith('Olá! Meu nome é Ana & Bia.'),
        t + 'texto do WhatsApp',
      );
      // Cada peça entra ao chegar à tela, uma vez, sem ficar nada escondido para quem percorre a página.
      const r = await c2.newPage();
      await r.goto(url);
      const total = await r.locator('.entra').count();
      conferir(total > 60, t + 'peças com movimento: ' + total);
      conferir(
        await r.evaluate(() => !document.querySelector('.capa .entra')),
        t + 'a capa não pode esperar a rolagem',
      );
      await r.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
          scrollTo({ top: y, behavior: 'instant' });
          await new Promise((f) => setTimeout(f, 60));
        }
      });
      await r.waitForTimeout(300);
      const falta = await r
        .locator('.entra:not(.chegou)')
        .evaluateAll((l) => l.filter((e) => e.getClientRects().length).map((e) => e.className));
      conferir(!falta.length, t + 'ficou escondido: ' + falta);
      // Foto que ainda não carregou já ocupa o lugar dela: a página não pode crescer depois.
      const semFoto = await c2.newPage();
      await semFoto.route('**/*.webp', (x) => x.abort());
      await semFoto.goto(url);
      const [alto, certo] = [
        await semFoto.evaluate(() => document.querySelector('#contato').offsetTop),
        await r.evaluate(() => document.querySelector('#contato').offsetTop),
      ];
      conferir(
        Math.abs(alto - certo) < 4,
        `${t}a página muda de altura com as fotos: ${alto} ${certo}`,
      );
      await semFoto.close();
      // Quem pula direto para o fim também encontra tudo o que ficou para trás.
      await r.reload();
      await r.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
      await r.waitForTimeout(400);
      const pulou = await r
        .locator('.entra:not(.chegou)')
        .evaluateAll((l) => l.filter((e) => e.getBoundingClientRect().bottom < 0).length);
      conferir(!pulou, t + 'peças escondidas acima depois de pular: ' + pulou);
      await r.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await r.locator('#cursos h2').scrollIntoViewIfNeeded();
      await r.waitForTimeout(1800);
      conferir(
        (await r.locator('#cursos h2').evaluate((e) => getComputedStyle(e).opacity)) === '1',
        t + 'título escondido depois de pular',
      );
      await r.close();
      await q.evaluate(() => {
        document.querySelectorAll('.entra').forEach((e) => e.classList.add('chegou'));
        document
          .getAnimations()
          .filter(
            (a) => a.animationName !== 'tempo' && a.effect.getTiming().iterations !== Infinity,
          )
          .forEach((a) => a.finish());
      });
      const { violations } = await q.evaluate(() => window.axe.run());
      for (const v of violations) erros.push(`${t}${v.id}: ${v.nodes[0].html.slice(0, 120)}`);
      await c2.close();
    }),
  );
  await b.close();
  servidor.close();
  console.log(erros.length ? erros.join('\n') : 'site: tudo certo em 5 tamanhos');
  process.exit(erros.length ? 1 : 0);
})();
