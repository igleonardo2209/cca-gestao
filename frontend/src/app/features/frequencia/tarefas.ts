/** Como o aluno entregou a tarefa de casa. Quem não foi conferido fica sem marcação e não conta. */
export const ENTREGAS = ['FEZ', 'PARTE', 'NAO_FEZ'] as const;
export type Entrega = (typeof ENTREGAS)[number];

export interface EntregaEnviada {
  alunoId: number;
  situacao: Entrega;
}
/** Só contagem: a nota de workbook continua sendo do professor. */
export interface ResumoTarefas {
  feitas: number;
  parte: number;
  naoFeitas: number;
}
export interface AlunoTarefa {
  id: number;
  foto: number;
  nome: string;
  situacao: Entrega | null;
  /** Não estava na aula em que a tarefa é conferida. */
  faltou: boolean;
}
/** A tarefa passada na aula anterior, conferida na aula aberta. */
export interface TarefaAnterior {
  /** Dia em que foi passada. */
  data: string;
  texto: string;
  podeConferir: boolean;
  alunos: AlunoTarefa[];
}
