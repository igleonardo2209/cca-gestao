import { Paginas } from '../andamento/modelos';

/** Como o aluno entregou a tarefa de casa. Quem não foi conferido fica sem marcação e não conta. */
export const ENTREGAS = ['FEZ', 'PARTE', 'NAO_FEZ'] as const;
export type Entrega = (typeof ENTREGAS)[number];
export const TOM_ENTREGA = { FEZ: 'sucesso', PARTE: 'aviso', NAO_FEZ: 'erro' } as const;

export interface EntregaEnviada {
  alunoId: number;
  situacao: Entrega;
}
/** Contagem das tarefas conferidas. É dela que sai a nota do critério marcado no livro. */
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
  paginas: Paginas | null;
  unidade: number | null;
  podeConferir: boolean;
  alunos: AlunoTarefa[];
}

export interface TarefaDaTurma extends ResumoTarefas {
  data: string;
  texto: string;
  paginas: Paginas | null;
  unidade: number | null;
  livro: string;
  /** Aula em que se confere: a seguinte já registrada. Sem ela, a tarefa ainda espera a próxima aula. */
  aulaSeguinte: string | null;
  conferida: boolean;
  /** Sem unidade em turma com avaliação: não entra em nenhuma nota. */
  foraDaNota: boolean;
  alunos: AlunoTarefa[];
}
export interface TarefasDaTurma {
  id: number;
  nome: string;
  livro: string;
  podeConferir: boolean;
  /** Das mais novas para as mais antigas, de todos os livros da turma. */
  tarefas: TarefaDaTurma[];
  /** Total no livro atual; quem mais deixou de fazer vem primeiro. */
  alunos: { id: number; foto: number; nome: string; resumo: ResumoTarefas | null }[];
}

export const temTarefa = (a: { tarefa: string; tarefaPaginas: Paginas | null }): boolean =>
  !!(a.tarefa || a.tarefaPaginas);
