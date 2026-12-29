import { ResultadoLivro, ResultadoProva } from '../app/features/avaliacoes/modelos';
import { ResumoTarefas } from '../app/features/frequencia/tarefas';

/** Regras puras de nota (DECISIONS.md, D09). Na Etapa 2 passam para o backend. */
export interface Peca {
  maximo: number;
  peso: number;
  /** A maior entre a original e as recuperações. */
  melhor: number | null;
}
export interface NotaCriterio {
  nome: string;
  minimo: number | null;
  valor: number | null;
  completa: boolean;
}

/** Duas casas, as mesmas do boletim. O ajuste corrige 1,005, que em binário fica logo abaixo. */
export const arredondar = (v: number): number => Math.round(v * 100 + 1e-7) / 100;

/** Avaliações do mesmo critério viram uma nota só, ponderada pelo peso e convertida para os pontos dele. */
export function notaDoCriterio(
  pecas: Peca[],
  pontos: number,
): Pick<NotaCriterio, 'valor' | 'completa'> {
  const lancadas = pecas.filter((p) => p.melhor !== null);
  const pesos = lancadas.reduce((s, p) => s + p.peso, 0);
  return {
    valor: pesos
      ? arredondar(
          (lancadas.reduce((s, p) => s + (p.melhor! / p.maximo) * p.peso, 0) / pesos) * pontos,
        )
      : null,
    completa: pecas.length > 0 && lancadas.length === pecas.length,
  };
}

/** Critério abaixo do mínimo já põe em recuperação; o total só é julgado com a prova completa. */
export function resultadoDaProva(notas: NotaCriterio[], mediaMinima: number): ResultadoProva {
  const lancadas = notas.filter((n) => n.valor !== null);
  if (!lancadas.length) return { total: null, completa: false, situacao: 'SEM_NOTAS', abaixo: [] };
  const total = arredondar(lancadas.reduce((s, n) => s + n.valor!, 0));
  const completa = notas.every((n) => n.completa);
  const abaixo = notas
    .filter((n) => n.completa && n.minimo !== null && n.valor! < n.minimo)
    .map((n) => n.nome);
  return {
    total,
    completa,
    abaixo,
    situacao:
      abaixo.length || (completa && total < mediaMinima)
        ? 'RECUPERACAO'
        : completa
          ? 'ATINGIU'
          : 'PARCIAL',
  };
}

/** Prova dispensada não falta nem entra na média. */
export function resultadoDoLivro(todas: ResultadoProva[]): ResultadoLivro {
  const provas = todas.filter((p) => p.situacao !== 'DISPENSADA');
  const completas = provas.filter((p) => p.completa);
  const parcial = completas.length < provas.length;
  return {
    media: completas.length
      ? arredondar(completas.reduce((s, p) => s + p.total!, 0) / completas.length)
      : null,
    parcial,
    situacao: provas.some((p) => p.situacao === 'RECUPERACAO')
      ? 'EM_RECUPERACAO'
      : provas.every((p) => p.situacao === 'SEM_NOTAS')
        ? 'SEM_NOTAS'
        : parcial
          ? 'EM_ANDAMENTO'
          : 'MEDIA_ATINGIDA',
  };
}

/** Fez vale 1, em parte vale metade e não fez vale zero. O que não foi conferido fica fora da conta. */
export function notaDasTarefas(r: ResumoTarefas, pontos: number): number {
  const total = r.feitas + r.parte + r.naoFeitas;
  return arredondar(((r.feitas + r.parte / 2) / total) * pontos);
}
