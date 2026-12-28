import { Horario } from '../../shared/modelos-pessoa';

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));

export interface Bloco<T> {
  item: T;
  inicio: string;
  fim: string;
  /** Posição em horas a partir do começo da grade. */
  topo: number;
  altura: number;
  /** Aulas ao mesmo tempo dividem a largura: faixa `faixa` de `faixas`. */
  faixa: number;
  faixas: number;
}

/** Primeira e última hora cheia que cobrem todas as aulas. */
export function limites(horarios: Horario[]): [number, number] {
  if (!horarios.length) return [8, 18];
  return [
    Math.floor(Math.min(...horarios.map((h) => minutos(h.inicio))) / 60),
    Math.ceil(Math.max(...horarios.map((h) => minutos(h.fim))) / 60),
  ];
}

export function blocosDoDia<T extends { horarios: Horario[] }>(
  itens: T[],
  dia: number,
  primeira: number,
): Bloco<T>[] {
  const blocos = itens
    .flatMap((item) => item.horarios.filter((h) => h.dia === dia).map((h) => ({ item, ...h })))
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fim.localeCompare(b.fim))
    .map(({ item, inicio, fim }): Bloco<T> => ({
      item,
      inicio,
      fim,
      topo: minutos(inicio) / 60 - primeira,
      altura: (minutos(fim) - minutos(inicio)) / 60,
      faixa: 0,
      faixas: 1,
    }));
  // Um grupo é uma sequência de aulas encadeadas por sobreposição; todas nele têm a mesma largura.
  let grupo: Bloco<T>[] = [];
  let fimDoGrupo = '';
  const fechar = () => {
    const faixas = Math.max(0, ...grupo.map((b) => b.faixa)) + 1;
    for (const b of grupo) b.faixas = faixas;
  };
  for (const b of blocos) {
    if (b.inicio >= fimDoGrupo) {
      fechar();
      grupo = [];
      fimDoGrupo = '';
    }
    while (grupo.some((x) => x.faixa === b.faixa && x.fim > b.inicio)) b.faixa++;
    grupo.push(b);
    if (b.fim > fimDoGrupo) fimDoGrupo = b.fim;
  }
  fechar();
  return blocos;
}
