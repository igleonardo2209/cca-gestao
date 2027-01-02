import { EncontroDoProfessor } from '../clube/modelos';
import { Paginas } from '../andamento/modelos';
import { TarefaAnterior } from './tarefas';
import { DadosPlano } from '../planejamento/modelos';
import { DadosDoCartao } from '../turmas/modelos';
import type { Reposicao } from '../reposicoes/modelos';
import { Horario } from '../../shared/modelos-pessoa';

export const SITUACOES = ['PRESENTE', 'AUSENTE', 'JUSTIFICADO'] as const;
export type Presenca = (typeof SITUACOES)[number];
export const TOM_PRESENCA = {
  PRESENTE: 'sucesso',
  AUSENTE: 'erro',
  JUSTIFICADO: 'aviso',
} as const;

export interface Totais {
  presencas: number;
  faltas: number;
  justificadas: number;
  /** Presenças ÷ (presenças + faltas), de 0 a 100. Falta justificada fica fora. */
  percentual: number | null;
  alerta: boolean;
}
export interface FrequenciaIdioma extends Totais {
  idioma: string;
}
export interface FrequenciaAluno extends FrequenciaIdioma {
  id: number;
  codigo: string;
  nome: string;
  turmaId: number;
  turma: string;
}
export interface FrequenciaTurma extends Totais, DadosDoCartao {
  aulas: number;
  emAlerta: number;
}
export interface PainelFrequencia {
  /** Percentual abaixo do qual o aluno entra em alerta. */
  limite: number;
  turmas: FrequenciaTurma[];
  alunos: FrequenciaAluno[];
}

export interface AulaPrevista {
  turmaId: number;
  turma: string;
  livro: string;
  data: string;
  inicio: string;
  fim: string;
  alunos: number;
  planejada: boolean;
  /** A turma é de outro professor. */
  substituindo: boolean;
}
export interface MinhasAulas {
  proxima: (AulaPrevista & { agora: boolean }) | null;
  /** Aulas dos últimos dias que ficaram sem chamada. */
  semRegistro: AulaPrevista[];
  /** Marcadas com o professor, inclusive as que já passaram e esperam confirmação. */
  reposicoes: Reposicao[];
  /** Encontros do Conversation Club com o professor: os de hoje, os próximos e os sem presença. */
  clube: EncontroDoProfessor[];
}

export interface ConteudoAula {
  conteudo: string;
  atividades: string;
  observacao: string;
  /** Tarefa de casa para a aula seguinte: instruções, páginas ou as duas coisas. */
  tarefa: string;
  tarefaPaginas: Paginas | null;
  /** Unidade do livro a que a tarefa pertence: diz em qual prova ela conta. */
  tarefaUnidade: number | null;
  /** Páginas do livro feitas na aula. */
  paginas: Paginas | null;
}
export interface PresencaEnviada {
  alunoId: number;
  situacao: Presenca;
  justificativa: string;
}
export interface AulaEnviada extends ConteudoAula {
  presencas: PresencaEnviada[];
}
export interface PresencaAluno {
  id: number;
  foto: number;
  codigo: string;
  nome: string;
  situacao: Presenca | null;
  justificativa: string;
  /** Reposição desta falta, marcada ou já feita. */
  reposicao: { data: string; feita: boolean } | null;
}
export interface Correcao {
  id: number;
  turmaId: number;
  turma: string;
  data: string;
  mudancas: { aluno: string; de: Presenca; para: Presenca; justificativa: string }[];
  motivo: string;
  situacao: 'PENDENTE' | 'APROVADA' | 'RECUSADA';
  por: string;
  em: string;
  decididaPor: string | null;
}
export interface Aula extends ConteudoAula {
  turmaId: number;
  turma: string;
  livro: string;
  horarios: Horario[];
  data: string;
  /** Preenchido quando a chamada foi salva: é o que marca a aula como dada. */
  registro: { por: string; em: string } | null;
  futura: boolean;
  /** A data não é um dia normal de aula desta turma. */
  foraDoDia: boolean;
  /** O que foi planejado, só para consulta: o conteúdo ministrado é registrado à parte. */
  planejado: DadosPlano | null;
  /** Unidades do livro, para escolher a da tarefa; `null` quando a turma não tem avaliação. */
  unidades: number | null;
  /** Tarefa da aula anterior, para conferir nesta. */
  tarefaAnterior: TarefaAnterior | null;
  /** `proxima` é `null` quando o livro acabou. */
  livroPaginas: {
    total: number | null;
    ultima: number | null;
    proxima: number | null;
    meta: number | null;
  };
  podePlanejar: boolean;
  podeRegistrar: boolean;
  podeJustificar: boolean;
  podeAprovar: boolean;
  alunos: PresencaAluno[];
  correcoes: Correcao[];
}
export interface AulaResumo {
  data: string;
  presencas: number;
  faltas: number;
  justificadas: number;
  conteudo: string;
  tarefa: string;
  tarefaPaginas: Paginas | null;
  tarefaUnidade: number | null;
  paginas: Paginas | null;
  por: string;
  correcaoPendente: boolean;
}
export interface AulasDaTurma {
  id: number;
  nome: string;
  horarios: Horario[];
  podeRegistrar: boolean;
  aulas: AulaResumo[];
}
