import { ResumoTarefas } from '../frequencia/tarefas';
import { DadosDoCartao } from '../turmas/modelos';
import { Papel } from '../configuracoes/modelos';
import { Resultado } from '../ano-letivo/modelos';
import { LivroDaTurma } from '../turmas/modelos';
import { Totais } from '../frequencia/modelos';

/** Uma prova do livro (lacuna do boletim) para um aluno. Dispensada: de antes de ele entrar na turma. */
export type SituacaoProva = 'SEM_NOTAS' | 'PARCIAL' | 'ATINGIU' | 'RECUPERACAO' | 'DISPENSADA';
/** O livro inteiro. Aprovado ou reprovado só existe depois do fechamento do livro. */
export type SituacaoLivro = 'SEM_NOTAS' | 'EM_ANDAMENTO' | 'EM_RECUPERACAO' | 'MEDIA_ATINGIDA';

export const TOM_PROVA = {
  SEM_NOTAS: 'neutro',
  DISPENSADA: 'neutro',
  PARCIAL: 'neutro',
  ATINGIU: 'sucesso',
  RECUPERACAO: 'erro',
} as const;
export const TOM_LIVRO = {
  SEM_NOTAS: 'neutro',
  EM_ANDAMENTO: 'neutro',
  EM_RECUPERACAO: 'erro',
  MEDIA_ATINGIDA: 'sucesso',
} as const;

export interface ResultadoProva {
  /** Soma dos critérios já lançados. */
  total: number | null;
  completa: boolean;
  situacao: SituacaoProva;
  /** Critérios que ficaram abaixo do mínimo deles. */
  abaixo: string[];
}
export interface ResultadoLivro {
  /** Média das provas completas. */
  media: number | null;
  /** Ainda faltam provas ou notas. */
  parcial: boolean;
  situacao: SituacaoLivro;
}

export interface DadosAvaliacao {
  criterio: string;
  nome: string;
  descricao: string;
  data: string | null;
  maximo: number;
  peso: number;
}
/** Sem `id` é a avaliação padrão do critério, que passa a existir quando recebe a primeira nota. */
export interface AvaliacaoTurma extends DadosAvaliacao {
  id: number | null;
  professor: string;
  comNotas: boolean;
  /** A nota vem da Thematic Class da turma e só muda lá. */
  thematicId?: number;
}
export interface Celula {
  valor: number | null;
  recuperacoes: { valor: number; data: string }[];
  /** Nota que vale: a maior entre a original e as recuperações. */
  melhor: number | null;
  /** Pontos do critério que o aluno trouxe de outra turma do mesmo livro. */
  recebido: number | null;
  /** Nota pelas tarefas de casa. Vale enquanto o professor não digitar outra. */
  calculada: number | null;
}
export interface Recuperavel {
  avaliacaoId: number;
  nome: string;
  maximo: number;
  melhor: number;
}
export interface AlunoLancamento extends ResultadoProva {
  id: number;
  codigo: string;
  nome: string;
  /** Na mesma ordem de `Lancamento.avaliacoes`. */
  celulas: Celula[];
  /** Tarefas de casa conferidas nas unidades desta prova. */
  tarefas: ResumoTarefas | null;
  recuperaveis: Recuperavel[];
}
/** Como o professor dividiu, nesta prova, os pontos que o livro deixa livres. */
export interface Divisao {
  /** Pontos que o livro já fixou. As partes somam o que falta para 100. */
  fixos: number;
  partes: ParteDaDivisao[];
  pendente: boolean;
  /** Muda até a primeira nota em uma das partes. */
  podeMudar: boolean;
}
export interface ParteDaDivisao {
  criterio: string;
  /** Zero deixa o critério fora desta prova. */
  pontos: number | null;
}
export interface Lancamento {
  /** Turma e livro, como em `LivroDaTurma.chave`. */
  turmaId: string;
  turma: string;
  livroId: number;
  /** Se o gabarito desta prova já foi enviado; `null` quando o livro não tem prova. */
  temGabarito: boolean | null;
  livro: string;
  /** Posição da prova, a partir de 1. */
  prova: number;
  provas: string[];
  mediaMinima: number;
  criterios: { nome: string; pontos: number; minimo: number | null }[];
  avaliacoes: AvaliacaoTurma[];
  /** `null` quando o livro fixa todos os pontos. */
  divisao: Divisao | null;
  alunos: AlunoLancamento[];
  podeLancar: boolean;
}
export interface NotaEnviada {
  avaliacaoId: number | null;
  criterio: string;
  alunoId: number;
  /** O que a tela mostrava: se outra pessoa mudou antes, a gravação é recusada. */
  anterior: number | null;
  valor: number | null;
}
export interface RecuperacaoEnviada {
  avaliacaoId: number;
  alunoId: number;
  valor: number;
  data: string;
}

export interface AlunoDaGrade extends ResultadoLivro {
  id: number;
  codigo: string;
  nome: string;
  provas: ResultadoProva[];
}
export interface NotasDaTurma {
  chave: string;
  nome: string;
  livros: LivroDaTurma[];
  livro: string;
  professor: string;
  provas: string[];
  mediaMinima: number;
  /** O livro ainda não tem avaliação em uso. */
  semAvaliacao: boolean;
  podeLancar: boolean;
  alunos: AlunoDaGrade[];
}
export interface TurmaNoPainel extends DadosDoCartao {
  chave: string;
  media: number | null;
  emRecuperacao: number;
  /** Notas que faltam nas provas já começadas. */
  faltando: number;
  semAvaliacao: boolean;
}
export interface AlunoEmRecuperacao {
  id: number;
  codigo: string;
  nome: string;
  /** Turma e livro, como em `LivroDaTurma.chave`. */
  turmaId: string;
  turma: string;
  prova: number;
  unidades: string;
  total: number;
  completa: boolean;
  abaixo: string[];
}
export interface PainelNotas {
  turmas: TurmaNoPainel[];
  recuperacao: AlunoEmRecuperacao[];
}

export interface AlteracaoNota {
  prova: string;
  avaliacao: string;
  /** 0 = nota original; 1, 2, 3… = recuperações. */
  tentativa: number;
  de: number | null;
  para: number | null;
  por: string;
  em: string;
}
export interface Boletim extends ResultadoLivro {
  escola: Papel;
  aluno: { id: number; codigo: string; nome: string };
  /** Turma e livro, como em `LivroDaTurma.chave`. */
  turmaId: string;
  turma: string;
  idioma: string;
  livro: string;
  nivel: string | null;
  professor: string;
  ano: number;
  mediaMinima: number;
  provas: string[];
  criterios: {
    nome: string;
    /** Vazio quando cada prova tem o próprio valor, em `notas.ate`. */
    pontos: number | null;
    notas: { ate: number | null; valor: number | null; completa: boolean; recuperacao: boolean }[];
  }[];
  resultados: ResultadoProva[];
  /** Só depois de a direção confirmar o fechamento. */
  resultado: Resultado | null;
  frequencia: Totais;
  observacoes: { id: number; texto: string; por: string; em: string; podeRemover: boolean }[];
  podeObservar: boolean;
  /** Só para quem acompanha a escola toda. */
  alteracoes: AlteracaoNota[] | null;
}
/** Resumo do livro na ficha do aluno. */
export interface NotasDoAluno extends ResultadoLivro {
  chave: string;
  turma: string;
  livro: string;
  /** A turma já passou deste livro, ou o curso terminou. */
  fechado: boolean;
  resultado: Resultado | null;
  tarefas: ResumoTarefas | null;
}
