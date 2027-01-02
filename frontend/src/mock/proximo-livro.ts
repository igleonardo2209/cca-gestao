import {
  Compra,
  FORMAS,
  MAX_PAGADOR,
  MAX_VALOR,
  MINIMO_DO_LIVRO,
  Opcao,
  Pagamento,
  PainelProximoLivro,
  PedidoDeLivro,
} from '../app/features/proximo-livro/modelos';
import { contar } from '../app/features/andamento/modelos';
import { LIVRO_A_DEFINIR, Livro, ultimoDoCurso } from '../app/features/materiais/modelos';
import { dataValida, hojeIso } from '../app/shared/formatos';
import { proximoId } from './acessos';
import type { AlunoGravado, Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import type { PedidoLivroGravado } from './gerador';
import { totalDoLivro, trechosFeitos } from './paginas';
import type { TurmaGravada } from './turmas';

const livroDe = (b: Banco, id: number): Livro => b.livros.find((l) => l.id === id)!;
const aDefinir = (l: Livro) => l.nome === LIVRO_A_DEFINIR;

function percentual(b: Banco, t: TurmaGravada): number | null {
  const total = totalDoLivro(b, t.livroId);
  return total === null ? null : (contar(trechosFeitos(b, t)) * 100) / total;
}
const compraDe = (p: PedidoLivroGravado): Compra[] =>
  p.pagamento ? [{ id: p.id, alunoId: p.alunoId, livroId: p.livroId, ...p.pagamento }] : [];

const opcoes = (b: Banco, atual: Livro): Opcao[] =>
  b.livros
    .filter((l) => l.disponivel && !aDefinir(l) && l.idioma === atual.idioma && l.id !== atual.id)
    .sort((x, y) => x.id - y.id)
    .map(({ id, nome }) => ({ id, nome }));

function painel(b: Banco): PainelProximoLivro {
  const turmas = b.turmas
    .filter((t) => t.situacao === 'ATIVA' && !aDefinir(livroDe(b, t.livroId)))
    .map((t) => ({ t, feito: percentual(b, t) }));
  const compras = b.pedidosLivros
    .flatMap(compraDe)
    .sort((x, y) => y.data.localeCompare(x.data) || y.id - x.id);
  const linha = (
    a: AlunoGravado,
    n: (typeof turmas)[number] | undefined,
    livro: Livro | undefined,
    compra: Compra | null,
  ): PedidoDeLivro => ({
    alunoId: a.id,
    aluno: a.nome,
    codigo: a.codigo,
    turmaId: n?.t.id ?? null,
    turma: n?.t.nome ?? '',
    emoji: n?.t.emoji ?? '',
    percentual: n?.feito ?? null,
    livroAtual: n ? livroDe(b, n.t.livroId).nome : '',
    livroId: livro?.id ?? null,
    livro: livro?.nome ?? '',
    opcoes: livro ? [] : opcoes(b, livroDe(b, n!.t.livroId)),
    compra,
  });

  const faltam = turmas.flatMap((n) =>
    n.t.vinculos.flatMap((v): PedidoDeLivro[] => {
      const a = b.alunos.find((x) => x.id === v.alunoId)!;
      if (v.fim || a.anonimizado || a.situacao !== 'ATIVO') return [];
      const { t, feito } = n;
      const atual = livroDe(b, t.livroId);
      const dele = compras.filter((c) => c.alunoId === a.id);
      const tem = (id: number) => dele.some((c) => c.livroId === id);
      const r: PedidoDeLivro[] = [];
      // A turma já virou o livro, e quem veio com ela ainda não comprou: não some da lista.
      const anterior = t.anteriores.at(-1);
      if (anterior && anterior.livroId !== t.livroId && v.inicio < t.cicloInicio && !tem(atual.id))
        r.push(linha(a, n, atual, null));
      if (feito === null || feito < MINIMO_DO_LIVRO || ultimoDoCurso(atual)) return r;
      const proximo = b.livros.find((l) => l.id === atual.proximoId);
      // A coleção acabou: vale o livro que foi escolhido durante este.
      const escolheu = () =>
        dele.some(
          (c) =>
            c.livroId !== atual.id &&
            livroDe(b, c.livroId).idioma === t.idioma &&
            c.data >= t.cicloInicio,
        );
      if (proximo ? !tem(proximo.id) : !escolheu()) r.push(linha(a, n, proximo, null));
      return r;
    }),
  );
  faltam.sort(
    (x, y) => x.turma.localeCompare(y.turma, 'pt-BR') || x.aluno.localeCompare(y.aluno, 'pt-BR'),
  );
  const feitos = compras.flatMap((c) => {
    const a = b.alunos.find((x) => x.id === c.alunoId)!;
    const livro = livroDe(b, c.livroId);
    const n = turmas.find(
      ({ t }) => t.idioma === livro.idioma && t.vinculos.some((v) => v.alunoId === a.id && !v.fim),
    );
    return a.anonimizado ? [] : [linha(a, n, livro, c)];
  });
  const usados = new Set(
    turmas.filter(({ t }) => t.vinculos.some((v) => !v.fim)).map(({ t }) => t.livroId),
  );
  return {
    minimo: MINIMO_DO_LIVRO,
    pedidos: [...faltam, ...feitos],
    semTotal: b.livros
      .filter((l) => usados.has(l.id) && totalDoLivro(b, l.id) === null && !ultimoDoCurso(l))
      .sort((x, y) => x.id - y.id)
      .map(({ id, nome }) => ({ id, nome })),
  };
}

function lerPagamento(p: Pagamento): Pagamento {
  const { valor, forma, data } = p;
  const pagador = String(p.pagador ?? '').trim();
  exigirValido(Number.isInteger(valor) && valor >= 0 && valor <= MAX_VALOR);
  exigirValido(pagador && pagador.length <= MAX_PAGADOR);
  exigirValido(FORMAS.includes(forma) && dataValida(data) && data <= hojeIso());
  return { valor, pagador, forma, data };
}

function solicitar(
  b: Banco,
  e: { alunoId: number; livroId: number; pagamento: Pagamento },
  u: UsuarioSimulado,
): void {
  const { alunoId, livroId } = e;
  const dele = painel(b).pedidos.filter((p) => p.alunoId === alunoId);
  const falta = dele.some(
    (p) =>
      !p.compra &&
      (p.livroId === null ? p.opcoes.some((o) => o.id === livroId) : p.livroId === livroId),
  );
  if (!falta && dele.some((p) => p.compra && p.livroId === livroId))
    throw new Falha(409, 'livro_ja_solicitado');
  exigirValido(falta);
  const pagamento = lerPagamento(e.pagamento);
  // O livro que já estava na folha do gerador, sem pagamento, é completado: não vira outro.
  const naFolha = b.pedidosLivros
    .filter((p) => p.alunoId === alunoId && p.livroId === livroId && !p.pagamento)
    .at(-1);
  if (naFolha) naFolha.pagamento = pagamento;
  else
    b.pedidosLivros.push({
      alunoId,
      livroId,
      chegada: '',
      entrega: '',
      pagamento,
      id: proximoId(b.pedidosLivros),
      autorId: u.colaboradorId,
      por: u.nome,
      em: new Date().toISOString(),
    });
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasProximoLivro(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const r = /^\/api\/proximo-livro(?:\/(aluno\/)?(\d+))?$/.exec(url);
  if (!r) return undefined;
  exigir('matriculas:editar');
  const id = Number(r[2]);
  if (metodo === 'GET' && !r[2]) return painel(b);
  if (metodo === 'GET' && r[1]) return painel(b).pedidos.filter((p) => p.alunoId === id);
  if (metodo === 'POST' && !r[2]) {
    solicitar(b, corpo as Parameters<typeof solicitar>[1], u);
    return painel(b);
  }
  if (r[1] || !['PUT', 'DELETE'].includes(metodo)) return undefined;
  const p = b.pedidosLivros.find((x) => x.id === id && x.pagamento);
  if (!p) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'PUT') p.pagamento = lerPagamento(corpo as Pagamento);
  else {
    if (p.chegada || p.entrega) throw new Falha(409, 'livro_chegou');
    b.pedidosLivros.splice(b.pedidosLivros.indexOf(p), 1);
  }
  return painel(b);
}
