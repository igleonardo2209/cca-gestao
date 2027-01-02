export const MAX_ANOTACAO = 1000;

/** Observação interna da equipe sobre o aluno. Não vai para o boletim nem para documentos. */
export interface Anotacao {
  id: number;
  texto: string;
  por: string;
  em: string;
  editadaEm: string | null;
  podeEditar: boolean;
  podeExcluir: boolean;
}
export interface Anotacoes {
  podeEscrever: boolean;
  lista: Anotacao[];
}
