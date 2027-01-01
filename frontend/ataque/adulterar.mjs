/**
 * Pega os envios de verdade que as telas fizeram no ensaio e adultera um campo por vez. Nenhum pode
 * derrubar o servidor, demorar como se o banco tivesse obedecido, nem mostrar detalhe interno.
 *
 * Uso: BASE=... CONTA=... node ataque/adulterar.mjs envios.jsonl
 */
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:8090';
const CONTA = process.env.CONTA ?? 'administrador@teste.local';
const SENHA = process.env.SENHA ?? 'uma-senha-de-teste';
const JUNTOS = 4;
const VALORES = [
  "'",
  "' OR '1'='1",
  "x'); SELECT pg_sleep(4)--",
  '<script>alert(1)</script>',
  '../../../../etc/passwd',
  '${jndi:ldap://x}{{7*7}}',
  'a\u0000b',
  '\ud800',
  '%00%0a\r\nSet-Cookie: x=1',
  'A'.repeat(150_000),
  '',
  '   ',
  '9999999-99-99',
  '2027-02-30',
  '+999999999-12-31',
  -1,
  0,
  1.5,
  2147483648,
  9.3e18,
  1e308,
  null,
  true,
  [],
  {},
  [null],
  [[[[]]]],
];
// Encerram a sessão ou conferem a senha, e errar cinco vezes bloqueia a conta, como deve. Estas são
// testadas no servidor (PedidosMalformadosTest). O campo da senha de quem confirma fica de fora
// pelo mesmo motivo (UsuariosTest).
const FORA = /^\/api\/(sessao|conta\/(senha|dois-fatores))/;
const VAZOU =
  /Exception|java\.|springframework|hibernate|postgres|SQLSTATE|SELECT .* FROM|root:x:/i;

let cookies = {};
const cabecalho = () => ({
  'Content-Type': 'application/json',
  Cookie: Object.entries(cookies)
    .map((c) => c.join('='))
    .join('; '),
  'X-XSRF-TOKEN': cookies['XSRF-TOKEN'] ?? '',
});
const guardar = (r) => {
  for (const c of r.headers.getSetCookie()) {
    const [nome, ...valor] = c.split(';')[0].split('=');
    cookies[nome] = valor.join('=');
  }
};
let entrando = null;
const entrar = () =>
  (entrando ??= (async () => {
    cookies = {};
    guardar(await fetch(`${BASE}/api/sessao`));
    const r = await fetch(`${BASE}/api/sessao`, {
      method: 'POST',
      headers: cabecalho(),
      body: JSON.stringify({ email: CONTA, senha: SENHA }),
    });
    guardar(r);
    entrando = null;
    if (!r.ok) throw new Error(`A conta não entra mais: ${r.status}`);
  })());

/** Cada lugar do envio onde cabe um valor: campos, itens de listas e os objetos inteiros. */
function* lugares(v, caminho = []) {
  yield caminho;
  if (v && typeof v === 'object')
    for (const k of Object.keys(v).slice(0, Array.isArray(v) ? 1 : 60))
      yield* lugares(v[k], [...caminho, k]);
}
const trocar = (v, [k, ...resto], novo) => {
  if (k === undefined) return novo;
  const c = Array.isArray(v) ? [...v] : { ...v };
  c[k] = trocar(c[k], resto, novo);
  return c;
};

const envios = new Map();
for (const linha of readFileSync(process.argv[2], 'utf8').trim().split('\n')) {
  const e = JSON.parse(linha);
  if (FORA.test(e.rota)) continue;
  let corpo = null;
  if (e.corpo) corpo = JSON.parse(e.corpo);
  const forma = JSON.stringify([...lugares(corpo)].map((c) => c.join('.')));
  envios.set(`${e.metodo} ${e.rota.split('?')[0].replace(/\d+/g, 'N')} ${forma}`, { ...e, corpo });
}

const fila = [];
for (const e of envios.values()) {
  if (e.corpo !== null)
    for (const c of lugares(e.corpo).filter((l) => l.at(-1) !== 'senha'))
      for (const v of VALORES)
        fila.push({ ...e, onde: c.join('.') || '(tudo)', v, corpo: trocar(e.corpo, c, v) });
  // Os números e as datas do endereço também.
  const pedacos = e.rota.split('/');
  pedacos.forEach((p, i) => {
    if (/^\d/.test(p))
      for (const v of [
        '0',
        '-1',
        '9223372036854775808',
        "1'",
        '1%00',
        '..%2f..',
        '2027-02-30',
        '%3Cx%3E',
      ])
        fila.push({ ...e, onde: `endereço ${i}`, v, rota: pedacos.with(i, v).join('/') });
  });
}

const contas = {};
const achados = new Map();
const achar = (tipo, p, r) => {
  const k = `${tipo} ${p.metodo} ${p.rota.split('?')[0].replace(/\d+/g, 'N')} ${p.onde}`;
  if (!achados.has(k)) achados.set(k, `${JSON.stringify(p.v)?.slice(0, 60)} → ${r}`);
};
async function atacar(p) {
  for (let vez = 0; vez < 2; vez++) {
    const t = performance.now();
    const r = await fetch(BASE + p.rota, {
      method: p.metodo,
      headers: cabecalho(),
      body: p.corpo === null ? undefined : JSON.stringify(p.corpo),
      signal: AbortSignal.timeout(20_000),
    });
    const texto = await r.text();
    const ms = performance.now() - t;
    if (r.status === 401 && vez === 0) {
      await entrar();
      continue;
    }
    contas[r.status] = (contas[r.status] ?? 0) + 1;
    if (r.status >= 500) achar('ERRO INTERNO', p, `${r.status} ${texto.slice(0, 120)}`);
    if (ms > 3500) achar('DEMOROU', p, `${Math.round(ms)} ms`);
    if (r.status >= 400 && VAZOU.test(texto)) achar('VAZOU', p, texto.slice(0, 160));
    return;
  }
}

await entrar();
const total = fila.length;
let caiu = null;
await Promise.all(
  Array.from({ length: JUNTOS }, async () => {
    for (let p; !caiu && (p = fila.shift());)
      await atacar(p).catch((e) => {
        achar('SEM RESPOSTA', p, e.message);
        if (/não entra/.test(e.message)) caiu = e;
      });
  }),
);
console.log(`${envios.size} envios diferentes, ${total} adulterados`, contas);
if (caiu) console.log(`PAROU com ${fila.length} por fazer: ${caiu.message}`);
for (const [k, v] of achados) console.log(`  ${k}: ${v}`);
console.log(achados.size || caiu ? `REPROVADO: ${achados.size} achados` : 'APROVADO');
process.exitCode = achados.size || caiu ? 1 : 0;
