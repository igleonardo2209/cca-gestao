import {
  Andamento,
  AndamentoDaTurma,
  contar,
  MAX_META,
  Paginas,
} from '../app/features/andamento/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { alcancaAula } from './frequencia';
import { aulasComPaginas, totalDoLivro, trechosFeitos } from './paginas';
import { temAula } from './planejamento';
import { anotar, TurmaGravada, turmasVisiveis } from './turmas';

const DIAS_A_FRENTE = 730;

function resumo(b: Banco, t: TurmaGravada): Andamento {
  const total = totalDoLivro(b, t.livroId);
  const feitas = contar(trechosFeitos(b, t));
  const aulas = aulasComPaginas(b, t).length;
  const media = aulas ? feitas / aulas : null;
  const meta = t.metaPaginas ?? null;
  return {
    turmaId: t.id,
    nome: t.nome,
    emoji: t.emoji,
    professor: b.equipe.find((c) => c.id === t.professorId)!.nome,
    livro: b.livros.find((l) => l.id === t.livroId)!.nome,
    livroId: t.livroId,
    total,
    feitas,
    faltam: total === null ? null : total - feitas,
    percentual: total === null ? null : (feitas / total) * 100,
    media,
    meta,
    ritmo: media === null || meta === null ? null : media >= meta ? 'NA_META' : 'ABAIXO',
  };
}

/** Dia da enésima aula a partir de agora, pulando feriados e recessos. */
function dataDaAula(b: Banco, t: TurmaGravada, n: number): string | null {
  const hoje = hojeIso();
  let restam = n;
  for (let i = 0; i <= DIAS_A_FRENTE; i++) {
    const data = somarDias(hoje, i);
    const dada = i === 0 && b.aulas.some((a) => a.turmaId === t.id && a.data === data);
    if (!dada && temAula(b, t, data) && --restam === 0) return data;
  }
  return null;
}

function detalhe(b: Banco, t: TurmaGravada, u: UsuarioSimulado): AndamentoDaTurma {
  const r = resumo(b, t);
  const trechos = trechosFeitos(b, t);
  const puladas: Paginas[] = [];
  let esperada = 1;
  for (const x of trechos) {
    if (x.de > esperada) puladas.push({ de: esperada, ate: x.de - 1 });
    esperada = x.ate + 1;
  }
  const porAula = r.media || r.meta;
  const aulas = r.faltam && porAula ? Math.ceil(r.faltam / porAula) : null;
  return {
    ...r,
    trechos,
    puladas,
    aulas: aulasComPaginas(b, t)
      .map((a) => ({ ...a, quantidade: a.ate - a.de + 1 }))
      .reverse(),
    previsao: aulas ? { aulas, data: dataDaAula(b, t, aulas) } : null,
    podeMudarMeta: alcancaAula(b, t, hojeIso(), u, 'meta:editar'),
  };
}

function mudarMeta(b: Banco, t: TurmaGravada, meta: number | null, u: UsuarioSimulado): void {
  if (!alcancaAula(b, t, hojeIso(), u, 'meta:editar')) throw new Falha(403, 'sem_permissao');
  exigirValido(meta === null || (Number.isInteger(meta) && meta >= 1 && meta <= MAX_META));
  if (meta === (t.metaPaginas ?? null)) return;
  t.metaPaginas = meta;
  if (meta) anotar(t, u.nome, 'META', { n: String(meta) });
  else anotar(t, u.nome, 'META_REMOVIDA');
}

export function rotasAndamento(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const ativas = () => turmasVisiveis(b, u).filter((t) => t.situacao === 'ATIVA');
  if (metodo === 'GET' && url === '/api/andamento') {
    exigir('turmas:ver');
    return ativas()
      .map((t) => resumo(b, t))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  }
  const rota = /^\/api\/turmas\/(\d+)\/(andamento|meta)$/.exec(url);
  if (!rota) return undefined;
  exigir('turmas:ver');
  const t = ativas().find((x) => x.id === Number(rota[1]));
  if (!t) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && rota[2] === 'andamento') return detalhe(b, t, u);
  if (metodo !== 'PUT' || rota[2] !== 'meta') return undefined;
  mudarMeta(b, t, (corpo as { paginas: number | null }).paginas, u);
  return detalhe(b, t, u);
}
