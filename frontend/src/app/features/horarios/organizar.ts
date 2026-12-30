import { Horario } from '../../shared/modelos-pessoa';

export interface Aula<T> {
  item: T;
  dia: number;
  inicio: string;
  fim: string;
}
export interface LinhaDeAulas<T> {
  id: string;
  /** Uma lista por dia, na ordem dos dias pedidos. */
  dias: Aula<T>[][];
}
type ComHorario = { nome: string; horarios: Horario[] };

/** Cada aula da semana, por hora e, no mesmo horário, por nome. */
export const aulasDe = <T extends ComHorario>(itens: T[]): Aula<T>[] =>
  itens
    .flatMap((item) => item.horarios.map(({ dia, inicio, fim }) => ({ item, dia, inicio, fim })))
    .sort(
      (x, y) =>
        x.inicio.localeCompare(y.inicio) ||
        x.fim.localeCompare(y.fim) ||
        x.item.nome.localeCompare(y.item.nome, 'pt-BR', { numeric: true }),
    );

/** De segunda a sexta, e sábado só quando há aula. */
export const diasComAula = (aulas: Aula<unknown>[]): number[] =>
  aulas.some((a) => a.dia === 6) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];

/** Uma linha para cada valor de `chave`, na ordem em que aparecem, com as aulas de cada dia. */
export function emLinhas<T>(
  aulas: Aula<T>[],
  dias: number[],
  chave: (a: Aula<T>) => string,
): LinhaDeAulas<T>[] {
  return [...new Set(aulas.map(chave))].map((id) => {
    const daLinha = aulas.filter((a) => chave(a) === id);
    return { id, dias: dias.map((dia) => daLinha.filter((a) => a.dia === dia)) };
  });
}
