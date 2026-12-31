import { Causa, FalhaDoSistema, ResumoDasFalhas } from '../app/features/falhas/modelos';
import { VER_FALHAS } from '../app/features/usuarios/modelos';
import { proximoId } from './acessos';
import { avisar, comPermissao, darBaixa } from './avisar';
import type { Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';

export interface FalhaGravada extends Omit<FalhaDoSistema, 'aberta' | 'voltou'> {
  /** Junta as repetidas. */
  chave: string;
}
interface ErroDaTela {
  tipo: string;
  tela: string;
  codigo?: string;
  onde: string[];
}
const CHAVE = 'falhas';
const aberta = (f: FalhaGravada): boolean => !f.resolvida || f.ultima > f.resolvida.em;
const completa = ({ chave: _, ...f }: FalhaGravada): FalhaDoSistema => ({
  ...f,
  andamento: aberta(f as FalhaGravada) ? (f.andamento ?? null) : null,
  aberta: aberta(f as FalhaGravada),
  voltou: !!f.resolvida && aberta(f as FalhaGravada),
});

function anotar(b: Banco, e: ErroDaTela): void {
  if (e.codigo === 'servidor') return;
  const causa: Causa = e.tipo === 'VersaoAntiga' ? 'VERSAO_ANTIGA' : 'TELA';
  const onde = causa === 'TELA' ? e.tela : '';
  const chave = [causa, onde, causa === 'TELA' && [e.tipo, e.codigo, e.onde[0]]].join('|');
  const agora = new Date().toISOString();
  const igual = b.falhas.find((f) => f.chave === chave);
  if (!igual || !aberta(igual)) {
    darBaixa(b, CHAVE);
    avisar(b, comPermissao(VER_FALHAS), {
      ...{ tipo: 'REGISTRO', texto: 'FALHA_NO_SISTEMA', dados: {}, rota: '/falhas' },
      chaves: [CHAVE],
    });
  }
  if (igual) Object.assign(igual, { vezes: igual.vezes + 1, ultima: agora });
  else
    b.falhas.push({
      ...{ id: proximoId(b.falhas), chave, causa, onde, pedido: null, vezes: 1 },
      detalhe: [e.tipo, e.codigo, `[${e.onde.join(', ')}]`].filter(Boolean).join(' '),
      ...{ primeira: agora, ultima: agora, andamento: null, resolvida: null },
    });
}

const MESES = 12;
function resumo(b: Banco): ResumoDasFalhas {
  const abertas = b.falhas.filter(aberta);
  const emAndamento = abertas.filter((f) => f.andamento).length;
  const hoje = new Date();
  const meses = Array.from({ length: MESES }, (_, i) => {
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - MESES + 1 + i, 1);
    const fim = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 1);
    const mes = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, '0')}-01`;
    const resolvidos = b.resolucoes.filter((em) => {
      const d = new Date(em);
      return d >= inicio && d < fim;
    }).length;
    return { mes, resolvidos };
  });
  return {
    incidentes: abertas.length - emAndamento,
    emAndamento,
    resolvidos: meses.reduce((n, m) => n + m.resolvidos, 0),
    meses,
  };
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasFalhas(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  if (`${metodo} ${url}` === 'POST /api/erros') {
    const e = corpo as ErroDaTela;
    if (e?.tela) anotar(b, e);
    return {};
  }
  const rota = /^\/api\/falhas(?:\/(\d+)(\/andamento)?|\/resumo)?$/.exec(url);
  if (!rota) return undefined;
  exigir(VER_FALHAS);
  if (metodo === 'GET' && url.endsWith('/resumo')) return resumo(b);
  if (metodo === 'GET' && !rota[1])
    return [...b.falhas].sort((x, y) => y.ultima.localeCompare(x.ultima)).map(completa);
  if (metodo !== 'PUT' || !rota[1]) return undefined;
  const f = b.falhas.find((x) => x.id === Number(rota[1]));
  if (!f) throw new Falha(404, 'nao_encontrado');
  if (!aberta(f)) throw new Falha(409, 'falha_resolvida');
  if (rota[2]) {
    const { emAndamento } = (corpo ?? {}) as { emAndamento?: boolean };
    exigirValido(typeof emAndamento === 'boolean');
    f.andamento = emAndamento ? { por: u.nome, em: new Date().toISOString() } : null;
    return completa(f);
  }
  const nota = String((corpo as { nota?: string }).nota ?? '').trim();
  exigirValido(nota.length <= 500);
  f.andamento = null;
  b.resolucoes.push(new Date().toISOString());
  f.resolvida = { por: u.nome, em: new Date().toISOString(), nota };
  if (!b.falhas.some(aberta)) darBaixa(b, CHAVE);
  return completa(f);
}
