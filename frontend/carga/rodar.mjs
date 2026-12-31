/**
 * Teste de carga (Fase 8): 50 pessoas usando o sistema ao mesmo tempo, cada uma com a própria sessão,
 * repetindo os pedidos que as telas de verdade fazem (carga/gravar.mjs), e com chamada, nota, busca e
 * recado de solicitação sendo gravados no meio. Todas saem do mesmo endereço de rede, como na escola.
 *
 * Uso: BASE=... SEGUNDOS=60 PAUSA=8 node carga/rodar.mjs telas.json
 * PAUSA é o tempo médio, em segundos, entre abrir uma tela e a próxima. As pessoas chegam ao longo de
 * CHEGADA segundos, como no começo do turno; com CHEGADA=0 entram todas no mesmo instante, que é o
 * pior caso e só precisa funcionar sem erro.
 */
import { readFileSync } from 'node:fs';
import { Agent, request } from 'node:http';

const BASE = new URL(process.env.BASE ?? 'http://localhost:8091');
const SEGUNDOS = Number(process.env.SEGUNDOS ?? 60);
const PAUSA = Number(process.env.PAUSA ?? 8);
const CHEGADA = Number(process.env.CHEGADA ?? 60);
const PESSOAS = Number(process.env.PESSOAS ?? 50);
const META = 2000; // D77
const telas = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const pedidos = [];
const aberturas = [];
const recusas = new Map();
let cairam = 0;

class Pessoa {
  constructor(n) {
    this.nome = `carga${n}`;
    this.modelo = telas[n <= 10 ? 'carga1' : n <= 14 ? 'carga11' : n <= 16 ? 'carga15' : 'carga17'];
    this.professor = n <= 10;
    this.cookies = {};
    // Um navegador abre no máximo seis conexões; o canal de avisos ocupa uma.
    this.agente = new Agent({ keepAlive: true, maxSockets: 5 });
  }

  pedir(metodo, rota, corpo, vivo = false) {
    const inicio = performance.now();
    return new Promise((ok) => {
      const r = request(
        {
          host: BASE.hostname,
          port: BASE.port,
          path: rota,
          method: metodo,
          agent: vivo ? undefined : this.agente,
          headers: {
            'Accept-Encoding': 'gzip',
            'Content-Type': 'application/json',
            Cookie: Object.entries(this.cookies)
              .map(([a, b]) => `${a}=${b}`)
              .join('; '),
            'X-XSRF-TOKEN': this.cookies['XSRF-TOKEN'] ?? '',
          },
        },
        (v) => {
          for (const c of v.headers['set-cookie'] ?? []) {
            const [par] = c.split(';');
            const i = par.indexOf('=');
            this.cookies[par.slice(0, i)] = par.slice(i + 1);
          }
          if (vivo) return void (v.resume(), v.on('error', () => undefined), ok({ fechar: r }));
          const partes = [];
          v.on('data', (p) => partes.push(p));
          v.on('end', () => {
            const ms = performance.now() - inicio;
            const chave = `${metodo} ${rota.split('?')[0].replace(/\d[\d-]*/g, 'N')}`;
            pedidos.push({ chave, ms, status: v.statusCode });
            if (v.statusCode >= 400 && !(rota === '/api/sessao' && metodo === 'GET')) {
              const c = `${v.statusCode} ${chave}`;
              recusas.set(c, (recusas.get(c) ?? 0) + 1);
            }
            ok({ status: v.statusCode, corpo: Buffer.concat(partes), tipo: v.headers });
          });
        },
      );
      r.on('error', () => {
        if (!vivo) cairam++;
        ok({ status: 0, corpo: Buffer.alloc(0) });
      });
      r.end(corpo === undefined ? undefined : JSON.stringify(corpo));
    });
  }

  async ler(rota) {
    const r = await this.pedir('GET', rota);
    if (r.status !== 200) return null;
    const { gunzipSync } = await import('node:zlib');
    const b = r.tipo['content-encoding'] === 'gzip' ? gunzipSync(r.corpo) : r.corpo;
    return JSON.parse(b.toString());
  }

  async abrir(nome, rotas) {
    const inicio = performance.now();
    const r = await Promise.all(rotas.map((x) => this.pedir('GET', x)));
    aberturas.push({
      nome: nome.replace(/\d[\d-]*/g, 'N'),
      ms: performance.now() - inicio,
      certa: r.every((x) => x.status === 200),
    });
  }

  async entrar() {
    await this.pedir('GET', '/api/sessao');
    const r = await this.pedir('POST', '/api/sessao', {
      email: this.nome,
      senha: 'uma-senha-de-teste',
    });
    if (r.status >= 300) return false;
    this.vivo = await this.pedir('GET', '/api/notificacoes/ao-vivo', undefined, true);
    await this.abrir('entrar', this.modelo.entrar);
    if (this.professor) {
      const t = await this.ler('/api/turmas');
      this.turmas = (t?.itens ?? t ?? []).map((x) => x.id);
      const a = await this.ler('/api/alunos');
      this.alunos = (a?.itens ?? a ?? []).map((x) => x.id);
    }
    return true;
  }

  async gravar() {
    if (!this.professor || !this.turmas?.length) {
      await this.pedir('POST', '/api/busca', {
        termo: ['ana', 'turma 1', 'exemplo'][this.vez % 3],
      });
      return;
    }
    const turma = this.turmas[this.vez % this.turmas.length];
    if (this.vez % 2) {
      const aula = await this.ler(`/api/turmas/${turma}/aulas/${HOJE}`);
      if (!aula) return;
      const texto = {
        conteudo: `Aula ${this.vez}`,
        atividades: '',
        observacao: '',
        tarefa: '',
        tarefaPaginas: null,
        tarefaUnidade: null,
        paginas: null,
      };
      const alunos = aula.alunos ?? aula.presencas ?? [];
      const nova = await this.pedir('POST', `/api/turmas/${turma}/aulas/${HOJE}`, {
        ...texto,
        presencas: alunos.map((a) => ({
          alunoId: a.alunoId ?? a.id,
          situacao: 'PRESENTE',
          justificativa: '',
        })),
      });
      if (nova.status === 409)
        await this.pedir('PUT', `/api/turmas/${turma}/aulas/${HOJE}/conteudo`, texto);
      return;
    }
    await this.nota(turma);
  }

  async nota(turma) {
    const chave = String(turma);
    const n = await this.ler(`/api/turmas/${chave}/notas/1`);
    const qual = n?.avaliacoes.findIndex((x) => x.id) ?? -1;
    const linha = n?.alunos[this.vez % n.alunos.length];
    if (qual < 0 || !linha) return;
    const a = n.avaliacoes[qual];
    const anterior = linha.celulas[qual].valor;
    await this.pedir('PUT', `/api/turmas/${chave}/notas/1`, [
      {
        avaliacaoId: a.id,
        criterio: a.criterio,
        alunoId: linha.alunoId ?? linha.id,
        anterior,
        valor: 1 + (this.vez % 9),
      },
    ]);
  }

  async usar(ate) {
    const nomes = Object.keys(this.modelo).filter((x) => x !== 'entrar' && this.modelo[x].length);
    this.vez = Math.floor(Math.random() * 100);
    while (Date.now() < ate) {
      await espera(PAUSA * 1000 * (0.4 + Math.random() * 1.2));
      if (Date.now() >= ate) break;
      const nome = nomes[Math.floor(Math.random() * nomes.length)];
      const minha = this.professor ? this.turmas?.[this.vez % 5] : null;
      // Cada professor abre as próprias turmas, e não as de quem foi gravado.
      const rotas = this.modelo[nome]
        .map((r, i) => {
          if (!minha) return r;
          if (r.startsWith('/api/fotos/alunos/')) return `/api/fotos/alunos/${this.alunos[i]}`;
          return r.replace(/turmas\/30/, `turmas/${minha}`);
        })
        .filter((r) => !(minha && r.includes('/boletins/')));
      if (rotas.length) await this.abrir(nome, rotas);
      this.vez++;
      if (this.vez % 4 === 0) await this.gravar();
    }
    this.vivo?.fechar?.destroy();
  }
}

const parte = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))] ?? 0;
const resumo = (l) => {
  const o = l.map((x) => x.ms).sort((a, b) => a - b);
  return [0.5, 0.95, 0.99, 1].map((p) => Math.round(parte(o, p)));
};

const pessoas = Array.from({ length: PESSOAS }, (_, i) => new Pessoa(i + 1));
const t0 = Date.now();
const entraram = (
  await Promise.all(
    pessoas.map(async (p, i) => {
      await espera((i * CHEGADA * 1000) / PESSOAS);
      return p.entrar();
    }),
  )
).filter(Boolean).length;
const daEntrada = aberturas.splice(0);
console.log(
  `Entraram ${entraram} de ${PESSOAS} em ${Date.now() - t0} ms; ` +
    `senha ${resumo(pedidos.filter((p) => p.chave === 'POST /api/sessao'))}; tela inicial ${resumo(daEntrada)}`,
);
pedidos.splice(0);
const inicio = Date.now();
await Promise.all(pessoas.map((p) => p.usar(inicio + SEGUNDOS * 1000)));
const minutos = (Date.now() - inicio) / 60_000;
console.log('Tempos em ms: metade, 95%, 99%, pior');
console.log(
  `Pedidos ${pedidos.length} (${Math.round(pedidos.length / minutos)} por minuto): ${resumo(pedidos)}`,
);
console.log(`Telas abertas ${aberturas.length}: ${resumo(aberturas)}`);
const grupos = Object.groupBy(aberturas, (a) => a.nome);
for (const [n, l] of Object.entries(grupos).sort((a, b) => resumo(b[1])[3] - resumo(a[1])[3]))
  console.log(`  ${n} (${l.length}): ${resumo(l)}`);
const escritas = Object.groupBy(
  pedidos.filter((p) => !p.chave.startsWith('GET')),
  (p) => p.chave,
);
for (const [n, l] of Object.entries(escritas))
  console.log(`  gravação ${n} (${l.length}): ${resumo(l)}`);
for (const [n, q] of recusas) console.log(`RECUSADO ${n}: ${q}`);
if (cairam) console.log(`CONEXÃO PERDIDA: ${cairam}`);
const lentas = [...(CHEGADA ? daEntrada : []), ...aberturas].filter((a) => a.ms > META).length;
// 409 é o segundo registro da mesma aula, que o teste provoca.
const erros = [...recusas].filter(([n]) => !n.startsWith('409')).length;
const passou = entraram === PESSOAS && !lentas && !erros && !cairam;
console.log(
  passou ? 'APROVADO' : `REPROVADO: ${lentas} telas acima de ${META} ms, ${erros} tipos de recusa`,
);
process.exit(passou ? 0 : 1);
