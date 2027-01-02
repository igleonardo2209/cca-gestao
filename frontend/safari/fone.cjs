const { abrir, espera, Key, By } = require('./base.cjs');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const U = process.env.BASE ?? 'http://127.0.0.1:4400';
// Procura pelo nome acessível, como um leitor de tela faria. Só o que está visível.
const ACHAR = `const [tipo,nome,raiz,n]=arguments;const S={botao:'button,[role=button]',link:'a[href]',titulo:'h1,h2,h3',campo:'input,select,textarea',grupo:'fieldset,[role=group]',texto:'*',linha:'tbody tr',item:'li',opcao:'[role=option]',lista:'[role=combobox]'};
const re=nome instanceof Object?new RegExp(nome.re):null;const bate=t=>{t=(t||'').replace(/\\s+/g,' ').trim();return re?re.test(t):t.replace(/\\s*\\*$/,'')===nome};
const vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
const rot=e=>{const id=e.getAttribute('aria-labelledby');if(id)return id.split(' ').map(i=>document.getElementById(i)?.textContent).join(' ');if(e.getAttribute('aria-label'))return e.getAttribute('aria-label');if(e.matches('fieldset'))return e.querySelector('legend')?.textContent;if(e.labels?.length)return e.labels[0].textContent;return e.textContent};
let base=document;if(raiz){const l=document.querySelectorAll(raiz);base=l[l.length-1];if(!base)return null}
let r=[...base.querySelectorAll(S[tipo]||tipo)].filter(e=>vis(e)&&(nome===null||bate(rot(e))));
if(tipo==='texto')r=r.filter(e=>![...e.children].some(c=>vis(c)&&bate(c.textContent)));return n==='conta'?r.length:r[n||0]||null`;
exports.fone = async function (n) {
  const s = await abrir(n),
    d = s.nav;
  const re = (x) => (x instanceof RegExp ? { re: x.source } : x);
  const f = { d, espera, ...s };
  const naMoldura = async () => {
    await d.switchTo().defaultContent();
    await d.switchTo().frame(await d.findElement(By.css('#f')));
  };
  await d.get(U + '/__fone');
  f.achar = async (t, nome = null, raiz = null, i = 0, ms = 6000) => {
    const fim = Date.now() + ms;
    for (;;) {
      const e = await d.executeScript(ACHAR, t, re(nome), raiz, i).catch(() => null);
      if (e) return e;
      if (Date.now() > fim) throw Error(`não achei ${t} "${nome}"${raiz ? ' em ' + raiz : ''}`);
      await espera(80);
    }
  };
  f.conta = async (t, nome, q, raiz = null) => {
    const fim = Date.now() + 6000;
    let v;
    for (;;) {
      v = await d.executeScript(ACHAR, t, re(nome), raiz, 'conta').catch(() => -1);
      if (v === q) return;
      if (Date.now() > fim) throw Error(`${t} "${nome}": esperava ${q}, achei ${v}`);
      await espera(80);
    }
  };
  f.ir = async (p) => {
    await d.switchTo().defaultContent();
    // Só pede a página nova depois que a anterior saiu: antes disso, o pedido às vezes se perde.
    await d.executeScript(
      `const f=document.getElementById('f'),p=arguments[0];f.onload=()=>{if(f.contentWindow.location.href!=='about:blank')return;f.onload=null;setTimeout(()=>f.src=p,30)};f.src='about:blank'`,
      p,
    );
    await espera(300);
    await naMoldura();
    const fim = Date.now() + 9000;
    while (
      !(await d
        .executeScript(
          `return !!document.querySelector('h1')&&!document.querySelector('mat-spinner')`,
        )
        .catch(() => false))
    ) {
      if (Date.now() > fim) throw Error('não abriu ' + p);
      await espera(80);
    }
  };
  // Clique de verdade, no centro do elemento; falha se algo o estiver cobrindo.
  f.tocar = async (t, nome, raiz, i) => {
    for (let k = 0; ; k++) {
      const e = await f.achar(t, nome, raiz, i);
      try {
        await d.executeScript(`arguments[0].scrollIntoView({block:'center'})`, e);
        await espera(60);
        await e.click();
        return;
      } catch (x) {
        if (k >= 12) throw Error(`toque em "${nome}": ${x.message.slice(0, 160)}`);
        await espera(250);
      }
    }
  };
  // Ao terminar de abrir, a janela leva o foco ao primeiro campo; antes disso a digitação se perderia.
  f.janela = async () => {
    await f.achar('[role=dialog]');
    await espera(900);
  };
  f.escrever = async (nome, v, raiz) => {
    if (
      raiz === '[role=dialog]' &&
      !(await d.executeScript(
        `const j=document.querySelector('[role=dialog]');const v=j.__pronta;j.__pronta=1;return v`,
      ))
    )
      await f.janela();
    const e = await f.achar('campo', nome, raiz);
    const tipo = await e.getAttribute('type');
    if (['date', 'time'].includes(tipo)) {
      await d.executeScript(
        `const e=arguments[0];Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,arguments[1]);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));e.dispatchEvent(new Event('blur'))`,
        e,
        v,
      );
    } else {
      await e.clear();
      await e.sendKeys(v);
    }
  };
  f.escolher = async (nome, op, raiz) => {
    const e = await f.achar('campo', nome, raiz);
    const ok = await d.executeScript(
      `const e=arguments[0],o=[...e.options].find(o=>o.text.trim()===arguments[1]);if(!o)return [...e.options].map(o=>o.text).join('|');e.value=o.value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return 1`,
      e,
      op,
    );
    if (ok !== 1) throw Error(`"${nome}" sem opção "${op}": ${ok}`);
  };
  f.entrar = async (c) => {
    await d.executeScript(`localStorage.clear()`).catch(() => {});
    await f.ir('/entrar');
    await f.tocar('botao', c);
    await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
  };
  f.trocar = async (c) => {
    await d.executeScript(
      `const b=JSON.parse(localStorage.CCA_API_SIMULADA);b.sessao=null;localStorage.CCA_API_SIMULADA=JSON.stringify(b)`,
    );
    await f.ir('/entrar');
    await f.tocar('botao', c);
    await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
  };
  f.foto = async (x) => {
    await d.switchTo().defaultContent();
    fs.writeFileSync(
      `${__dirname}/fotos/${x}.png`,
      await (await d.findElement(By.css('#f'))).takeScreenshot(),
      'base64',
    );
    await naMoldura();
  };
  // Acessibilidade, rolagem lateral, itens fora do cartão, campos pequenos (o iPhone dá zoom abaixo de 16 px) e erros.
  f.ok = async (onde) => {
    await espera(350);
    await d.executeScript(axe);
    const r =
      await d.executeAsyncScript(`const fim=arguments[arguments.length-1];axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>fim({axe:r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target).join(' | ')),
    sobra:[document.documentElement,...document.querySelectorAll('main,main .cartao,mat-dialog-content')].filter(e=>e.scrollWidth-e.clientWidth>1).map(e=>e.tagName+'.'+e.className+' '+(e.scrollWidth-e.clientWidth)),
    zoom:[...document.querySelectorAll('input:not([type=radio]):not([type=checkbox]):not([type=file]),select,textarea')].filter(e=>e.getClientRects().length&&parseFloat(getComputedStyle(e).fontSize)<16).map(e=>(e.labels?.[0]?.textContent||e.id)+' '+getComputedStyle(e).fontSize),erros:__erros}),e=>fim({axe:[String(e)],sobra:[],zoom:[],erros:[]}))`);
    const p = [
      ...r.axe,
      ...r.sobra.map((x) => 'sobra ' + x),
      ...r.zoom.map((x) => 'zoom ' + x),
      ...r.erros.map((x) => 'erro ' + x),
    ];
    if (p.length) f.achados.push(`${onde}: ${p.join('; ')}`);
  };
  f.tamanho = async (w, h) => {
    await d.switchTo().defaultContent();
    await d.executeScript(
      `const e=document.getElementById('f').style;e.width='${w}px';e.height='${h}px'`,
    );
    await naMoldura();
  };
  f.achados = [];
  return f;
};
