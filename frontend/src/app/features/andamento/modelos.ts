/** Da primeira à última página, contando as duas. */
export interface Paginas {
  de: number;
  ate: number;
}
export type Ritmo = 'NA_META' | 'ABAIXO';
/** Até onde uma turma ativa chegou no livro atual. */
export interface Andamento {
  turmaId: number;
  nome: string;
  emoji: string;
  professor: string;
  livro: string;
  livroId: number;
  /** `null` enquanto o livro não tem o total de páginas cadastrado. */
  total: number | null;
  /** Página repetida em outra aula conta uma vez só. */
  feitas: number;
  faltam: number | null;
  /** De 0 a 100. */
  percentual: number | null;
  /** Páginas novas por aula, entre as aulas que registraram páginas. */
  media: number | null;
  meta: number | null;
  /** `null` sem meta ou sem páginas registradas. */
  ritmo: Ritmo | null;
}
export interface AndamentoDaTurma extends Andamento {
  trechos: Paginas[];
  /** Buracos antes da última página feita. */
  puladas: Paginas[];
  /** Da mais nova para a mais antiga. */
  aulas: (Paginas & { data: string; quantidade: number })[];
  /** Pela média da turma ou, sem ela, pela meta. A data é `null` se passar do ano letivo cadastrado. */
  previsao: { aulas: number; data: string | null } | null;
  podeMudarMeta: boolean;
}

export const MAX_PAGINAS = 2000;
export const MAX_META = 100;

export const intervalo = ({ de, ate }: Paginas): string => (de === ate ? `${de}` : `${de}–${ate}`);
export const intervalos = (lista: Paginas[]): string => lista.map(intervalo).join(', ');

/** O campo de número do formulário entrega texto; vazio é `null`. */
export const numero = (v: unknown): number | null => (v === null || v === '' ? null : Number(v));

/** Junta trechos repetidos, sobrepostos ou vizinhos. */
export function juntar(lista: Paginas[]): Paginas[] {
  const r: Paginas[] = [];
  for (const { de, ate } of [...lista].sort((x, y) => x.de - y.de)) {
    const ultimo = r.at(-1);
    if (ultimo && de <= ultimo.ate + 1) ultimo.ate = Math.max(ultimo.ate, ate);
    else r.push({ de, ate });
  }
  return r;
}
export const contar = (trechos: Paginas[]): number =>
  trechos.reduce((s, t) => s + t.ate - t.de + 1, 0);
