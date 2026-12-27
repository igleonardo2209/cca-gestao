export interface Criterio {
  nome: string;
  pontos: number;
  /** Abaixo deste valor o aluno fica em recuperação, mesmo com o total acima da média. */
  minimo: number | null;
}
export interface Esquema {
  versao: number;
  mediaMinima: number;
  criterios: Criterio[];
}
export interface Material {
  id: number;
  nome: string;
  idioma: string;
  ativo: Esquema | null;
  rascunho: Esquema | null;
}
export interface CriteriosEnviados {
  mediaMinima: number;
  criterios: Criterio[];
  ativar: boolean;
}
