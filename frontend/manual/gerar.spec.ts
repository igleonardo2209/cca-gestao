import { Browser, expect, Page, test } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Manual, MANUAIS, Marca, Tela } from './conteudo';

/** Gera um PDF por cargo em `manual/pdf`, com as telas de exemplo e as dúvidas do próprio sistema. */
const RAIZ = join(__dirname, '..');
const textos = JSON.parse(readFileSync(join(RAIZ, 'public/ajuda/pt-BR.json'), 'utf8'));
const dados = (arquivo: string, tipo: string) =>
  `data:${tipo};base64,${readFileSync(join(RAIZ, arquivo)).toString('base64')}`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

interface Duvida {
  pergunta: string;
  dica: string;
  passos: { texto: string; escolha: boolean }[];
}
interface Foto {
  src: string;
  marcas: { x: number; y: number }[];
}

async function entrar(page: Page, conta: string) {
  await page.clock.setFixedTime(new Date('2027-03-10T14:10:00'));
  await page.goto('/entrar');
  await page.getByRole('button', { name: conta, exact: true }).click();
  await page.waitForURL(/dashboard/);
}

async function sair(page: Page) {
  await page.goto('/dashboard');
  await page.locator('header button.usuario').click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await page.waitForURL(/entrar/);
}

/** O que o cargo pode fazer, como ele lê em Dúvidas frequentes. */
async function duvidas(page: Page) {
  await page.goto('/duvidas');
  const grupos: { titulo: string; lista: Duvida[] }[] = [];
  const filtros = page.locator('cca-filtro-rapido button');
  await expect(filtros.first()).toBeVisible();
  for (const f of await filtros.all()) {
    await f.click();
    await expect(f).toHaveAttribute('aria-pressed', 'true');
    grupos.push({
      titulo: await page.locator('main h2').first().innerText(),
      lista: await page.locator('ul.lista > li').evaluateAll((l) =>
        l.map((li) => ({
          pergunta: li.querySelector('h3')!.textContent!.trim(),
          dica: li.querySelector('p')!.textContent!.trim(),
          passos: [...li.querySelectorAll('ol span')].map((s) => ({
            texto: s.textContent!.trim(),
            escolha: s.classList.contains('escolha'),
          })),
        })),
      ),
    });
  }
  return grupos;
}

function achar(page: Page, m: Marca) {
  const main = page.locator('main');
  // A bolinha de uma opção fica escondida: o que se vê é o rótulo.
  if (m.tipo === 'radio') return main.locator('label').filter({ hasText: m.alvo }).first();
  return main
    .getByRole(m.tipo ?? 'button', { name: m.alvo, exact: typeof m.alvo === 'string' })
    .first();
}

/** De um campo, a caixa inteira: o número fica no canto dela. */
function moldura(page: Page, m: Marca) {
  const alvo = achar(page, m);
  return m.tipo === 'textbox' || m.tipo === 'combobox'
    ? alvo.locator('xpath=ancestor-or-self::*[self::mat-form-field or self::input][last()]')
    : alvo;
}

async function arrumar(page: Page) {
  // O que só existe na demonstração não aparece no manual.
  await page.addStyleTag({
    content: '.demo, header .selo, cca-sino .numero { display: none !important }',
  });
  await page
    .getByText('Demonstração', { exact: true })
    .evaluateAll((l) => l.forEach((e) => e.remove()));
  await page.evaluate(() => document.fonts.ready);
  // Um quadro pode começar a carregar depois dos outros: espera e só então confere.
  await page.waitForTimeout(700);
  await expect(page.getByText(/Carregando/)).toHaveCount(0);
}

async function fotografar(page: Page, t: Tela): Promise<Foto> {
  if (t.antes) await t.antes(page);
  else await page.goto(t.rota);
  for (const m of t.marcas) await expect(achar(page, m), `${t.titulo}: ${m.alvo}`).toBeVisible();
  await arrumar(page);
  const area = (await page.locator('main').boundingBox())!;
  const caixas = [];
  for (const m of t.marcas) caixas.push((await moldura(page, m).boundingBox())!);
  const topo = t.desde
    ? (await page.getByRole('heading', { name: t.desde, exact: true }).boundingBox())!.y - 30
    : area.y;
  const altura = Math.min(
    area.y + area.height - topo,
    Math.max(430, ...caixas.map((c) => c.y + c.height - topo + 40)),
  );
  const foto = await page.screenshot({
    clip: { x: area.x, y: topo, width: area.width, height: altura },
    type: 'jpeg',
    quality: 82,
  });
  return {
    src: `data:image/jpeg;base64,${foto.toString('base64')}`,
    // No canto do botão ou do campo; ao lado do título. Assim o número não cobre o texto.
    marcas: caixas.map((c, i) => {
      const titulo = t.marcas[i].tipo === 'heading';
      return {
        x: ((c.x - area.x - (titulo ? 18 : 0)) / area.width) * 100,
        y: ((c.y - topo + (titulo ? c.height / 2 : 2)) / altura) * 100,
      };
    }),
  };
}

const passos = (d: Duvida) =>
  `<ol class="caminho">${d.passos.map((p) => `<li class="${p.escolha ? 'escolha' : ''}"><span>${esc(p.texto)}</span></li>`).join('')}</ol>`;
const numerada = (src: string, marcas: { x: number; y: number }[], textosDasMarcas: string[]) => `
  <figure><div class="foto"><img src="${src}" alt="">${marcas.map((m, i) => `<b style="left:${m.x}%;top:${m.y}%">${i + 1}</b>`).join('')}</div>
  <ol class="legenda">${textosDasMarcas.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></figure>`;

async function geral(page: Page, noCelular: string) {
  await page.setViewportSize({ width: 1240, height: 700 });
  await page.goto('/dashboard');
  await arrumar(page);
  const alvos = [
    page.locator('aside a').first(),
    page.locator('cca-busca-geral'),
    page.locator('cca-sino'),
    page.locator('header button.usuario'),
    page.getByRole('link', { name: 'Dúvidas frequentes' }).first(),
  ];
  const marcas = [];
  for (const a of alvos) {
    const c = (await a.boundingBox())!;
    const noMenu = c.x < 100;
    marcas.push({
      x: ((noMenu ? c.x + c.width : c.x) / 1240) * 100,
      y: ((c.y + (noMenu ? c.height / 2 : 4)) / 700) * 100,
    });
  }
  const fotografia = async () =>
    `data:image/jpeg;base64,${(await page.screenshot({ type: 'jpeg', quality: 85 })).toString('base64')}`;
  const computador = await fotografia();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(noCelular);
  await arrumar(page);
  const celular = await fotografia();
  await page.setViewportSize({ width: 1240, height: 2400 });
  const tela = numerada(computador, marcas, [
    'Menu: todas as partes do sistema que o seu cargo usa.',
    'Busca: digite o começo do nome de um aluno, turma ou comunicado, de qualquer página.',
    'Sino: os avisos que chegaram para você.',
    'Seu nome: senha, foto, duas etapas e o botão Sair.',
    'Dúvidas frequentes: o caminho de cada tarefa, com pesquisa.',
  ]);
  return { tela, computador, celular };
}

async function telaDeEntrada(browser: Browser, baseURL: string): Promise<string> {
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 1000, height: 640 },
    deviceScaleFactor: 2,
    locale: 'pt-BR',
  });
  const page = await c.newPage();
  await page.goto('/entrar');
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
  await arrumar(page);
  const foto = await page.screenshot({ type: 'jpeg', quality: 82 });
  await c.close();
  return `data:image/jpeg;base64,${foto.toString('base64')}`;
}

function montar(
  m: Manual,
  p: {
    capa: { computador: string; celular: string };
    entrada: string;
    geral: string;
    fotos: Foto[];
    grupos: { titulo: string; lista: Duvida[] }[];
  },
) {
  const todas = new Map(p.grupos.flatMap((g) => g.lista).map((d) => [d.pergunta, d]));
  const comeco = m.comeco?.perguntas.map((id) => {
    const d = todas.get(textos[id].pergunta);
    if (!d) throw new Error(`${m.cargo} não tem a dúvida ${id}`);
    return d;
  });
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Manual do sistema: ${m.cargo}</title>
  <style>
  @font-face{font-family:Alfa;src:url(${dados('node_modules/@fontsource/alfa-slab-one/files/alfa-slab-one-latin-400-normal.woff2', 'font/woff2')})}
  @font-face{font-family:Publica;font-weight:100 900;src:url(${dados('node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2', 'font/woff2')})}
  ${readFileSync(join(__dirname, 'estilo.css'), 'utf8').replace('CARGO', m.cargo)}</style></head><body>
  <section class="capa">
    <svg class="fundo" viewBox="0 0 210 297" aria-hidden="true"><defs><radialGradient id="azul" cx=".25" cy=".12" r="1"><stop offset="0" stop-color="#1c50c9"/><stop offset=".5" stop-color="#0b2570"/><stop offset="1" stop-color="#051740"/></radialGradient></defs>
      <path d="M0 0H210V147C160 207 70 218 0 184Z" fill="#cb0a20"/><path d="M0 0H210V139C160 200 70 212 0 179Z" fill="#fff"/><path d="M0 0H210V135C160 196 70 208 0 175Z" fill="url(#azul)"/></svg>
    <img class="aguia" src="${dados('public/marca/aguia-menu.svg', 'image/svg+xml')}" alt="">
    <img class="logo" src="${dados('public/marca/logo.webp', 'image/webp')}" alt="CCA English School">
    <div class="nome"><p>Manual do sistema</p><h1>${m.cargo}</h1><p class="resumo">${m.resumo}</p></div>
    <div class="computador"><img src="${p.capa.computador}" alt=""></div><div class="celular"><img src="${p.capa.celular}" alt=""></div>
    <p class="pe">Sistema de Gestão Escolar</p>
  </section>
  <section><h2>Entrar no sistema</h2>
    <p>Use o endereço, o e-mail ou usuário e a senha provisória que a direção entregar a você. Serve no computador, no tablet e no celular.</p>
    <img class="entrada" src="${p.entrada}" alt="">
    <div class="duas"><div><h3>Na primeira vez</h3><ol><li>Digite o seu e-mail ou usuário e a senha provisória.</li><li>Crie a sua senha quando o sistema pedir.</li><li>Toque no seu nome, no topo, e ligue a verificação em duas etapas. Guarde os códigos de reserva.</li></ol></div>
    <div><h3>Para proteger os alunos</h3><ul><li>Cada pessoa usa o próprio acesso. Não empreste a senha.</li><li>Em computador usado por outras pessoas, toque em Sair ao terminar.</li><li>Não mande fotos da tela com dados de alunos.</li><li>Desconfiou de algo? Troque a senha e avise a direção.</li></ul></div></div>
  </section>
  <section><h2>Conhecer a tela</h2><p>Estas partes aparecem em todas as páginas. Os nomes nas fotos deste manual são inventados.</p>${p.geral}
    <p class="nota">Para voltar à página anterior, use a seta acima do título. Em Minha conta dá para mudar o tamanho da letra, o tema escuro e o idioma.</p></section>
  ${comeco ? `<section><h2>${m.comeco!.titulo}</h2><p>${m.comeco!.texto}</p><ol class="ordem">${comeco.map((d) => `<li><h3>${esc(d.pergunta.replace(/^Como (.)/, (_, l) => l.toUpperCase()).replace(/\?$/, ''))}</h3>${passos(d)}<p>${esc(d.dica)}</p></li>`).join('')}</ol></section>` : ''}
  ${m.telas
    .map(
      (t, i) =>
        `<section class="tela"><h2>${t.titulo}</h2><p>${t.texto}</p>${numerada(
          p.fotos[i].src,
          p.fotos[i].marcas,
          t.marcas.map((x) => x.texto),
        )}</section>`,
    )
    .join('')}
  <section class="tudo"><h2>Como fazer cada coisa</h2><p>O caminho de cada tarefa do seu cargo, com o nome que está no botão. Contorno tracejado é algo que você escolhe.</p>
  ${p.grupos.map((g) => `<h3 class="grupo">${esc(g.titulo)}</h3>${g.lista.map((d) => `<article><h4>${esc(d.pergunta)}</h4>${passos(d)}<p>${esc(d.dica)}</p></article>`).join('')}`).join('')}</section>
  <section class="fim"><h2>Se algo não der certo</h2><ul><li><b>Uma mensagem de erro apareceu:</b> leia o que ela diz e tente de novo. Se continuar, avise com o nome da página e a hora.</li><li><b>Não consigo entrar:</b> depois de 5 senhas erradas a conta é bloqueada. Peça à direção para desbloquear.</li><li><b>Um botão deste manual não aparece:</b> o seu cargo pode não ter essa permissão. Fale com a direção.</li><li><b>Ficou uma dúvida:</b> abra Dúvidas frequentes, no pé do menu, ou a Central de ajuda, que mostra cada parte da tela.</li></ul></section>
  </body></html>`;
}

for (const m of MANUAIS)
  test(m.cargo, async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    const abrir = (exemplos: string) =>
      browser.newContext({
        baseURL,
        locale: 'pt-BR',
        deviceScaleFactor: 2,
        viewport: { width: 1240, height: 2400 },
        storageState: {
          cookies: [],
          origins: [
            {
              origin: baseURL!,
              localStorage: [
                { name: 'CCA_TUTORIAL_VISTO', value: '1' },
                { name: 'CCA_EXEMPLOS', value: exemplos },
              ],
            },
          ],
        },
      });
    // As dúvidas vêm da conta com o cargo certo, mesmo quando as fotos vêm de outra.
    const proprio = await abrir(m.cargo === m.conta ? '1' : 'escola');
    const leitura = await proprio.newPage();
    await entrar(leitura, m.cargo);
    const grupos = await duvidas(leitura);
    await proprio.close();

    const contexto = await abrir('1');
    const page = await contexto.newPage();
    await entrar(page, m.conta);
    const inicio = await geral(page, m.celular);
    const fotos: Foto[] = [];
    let conta = m.conta;
    for (const t of m.telas) {
      if ((t.conta ?? m.conta) !== conta) {
        conta = t.conta ?? m.conta;
        await sair(page);
        await entrar(page, conta);
      }
      fotos.push(await fotografar(page, t));
    }
    const entrada = await telaDeEntrada(browser, baseURL!);
    await page.setContent(montar(m, { entrada, geral: inicio.tela, capa: inicio, fotos, grupos }));
    await page.evaluate(() => document.fonts.ready);
    mkdirSync(join(__dirname, 'pdf'), { recursive: true });
    await page.pdf({
      path: join(__dirname, `pdf/manual-${m.arquivo}.pdf`),
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
      outline: true,
    });
    await contexto.close();
  });
