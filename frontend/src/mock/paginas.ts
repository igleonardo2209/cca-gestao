import { juntar, MAX_PAGINAS, Paginas } from '../app/features/andamento/modelos';
import type { Banco } from './dados';
import { exigirValido } from './falha';
import type { TurmaGravada } from './turmas';

export const totalDoLivro = (b: Banco, livroId: number): number | null =>
  b.livros.find((l) => l.id === livroId)!.paginas ?? null;

/** Aulas do livro que registraram páginas, da mais antiga para a mais nova. */
export const aulasComPaginas = (b: Banco, t: TurmaGravada) =>
  b.aulas
    .filter((a) => a.turmaId === t.id && a.ciclo === t.ciclo)
    .flatMap(({ data, paginas }) => (paginas ? [{ data, ...paginas }] : []))
    .sort((x, y) => x.data.localeCompare(y.data));

/** Trechos já feitos. Se o total do livro diminuir depois, o que passa dele não conta. */
export function trechosFeitos(b: Banco, t: TurmaGravada): Paginas[] {
  const total = totalDoLivro(b, t.livroId) ?? MAX_PAGINAS;
  return juntar(aulasComPaginas(b, t))
    .filter((x) => x.de <= total)
    .map(({ de, ate }) => ({ de, ate: Math.min(ate, total) }));
}

/** O que a tela da aula precisa para sugerir e conferir as páginas. */
export function paginasNaAula(b: Banco, t: TurmaGravada, data: string) {
  const antes = aulasComPaginas(b, t).filter((a) => a.data < data);
  const total = totalDoLivro(b, t.livroId);
  const ultima = Math.max(0, ...antes.map((a) => a.ate));
  return {
    total,
    ultima: ultima || null,
    proxima: total && ultima >= total ? null : ultima + 1,
    meta: t.metaPaginas ?? null,
  };
}

export function lerPaginas(b: Banco, t: TurmaGravada, p: Paginas | null | undefined) {
  if (!p) return null;
  const { de, ate } = p;
  exigirValido(Number.isInteger(de) && Number.isInteger(ate) && de >= 1 && ate >= de);
  exigirValido(ate <= (totalDoLivro(b, t.livroId) ?? MAX_PAGINAS));
  return { de, ate };
}
