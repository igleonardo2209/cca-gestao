import { Horario, Movimento } from '../../shared/modelos-pessoa';

export type Saida = 'TRANSFERENCIA' | 'INTERRUPCAO' | 'RETIRADA' | 'ENCERRAMENTO' | 'REPROVACAO';
/** FORMANDA está no último livro do curso; FORMADA encerrou nele, com alguém aprovado. */
export type Formatura = 'FORMANDA' | 'FORMADA';
export type Lotacao = 'LIVRE' | 'QUASE' | 'LOTADA';

/** Um livro da turma. `chave` é o endereço das notas dele. */
export interface LivroDaTurma {
  chave: string;
  livro: string;
  atual: boolean;
}
export interface DadosTurma {
  nome: string;
  /** Um emoji, ou vazio. Identifica a turma nas telas. */
  emoji: string;
  idioma: string;
  livroId: number;
  professorId: number;
  /** Ano em que a turma começa. Ela continua nos seguintes. */
  ano: number;
  capacidade: number;
  horarios: Horario[];
}
export interface TurmaResumo extends DadosTurma {
  id: number;
  codigo: string;
  situacao: 'ATIVA' | 'ENCERRADA';
  livro: string;
  nivel: string | null;
  professor: string;
  /** Quem dá a aula hoje no lugar do titular. */
  substituto: { nome: string; ate: string } | null;
  alunoIds: number[];
  vagas: number;
  lotacao: Lotacao;
  /** O livro ainda não tem avaliação em uso: a turma funciona, mas não recebe notas. */
  semAvaliacao: boolean;
  formatura: Formatura | null;
}
/** O que o cartão mostra em qualquer tela. */
export type DadosDoCartao = Pick<
  TurmaResumo,
  | 'id'
  | 'nome'
  | 'emoji'
  | 'codigo'
  | 'idioma'
  | 'livro'
  | 'nivel'
  | 'professor'
  | 'substituto'
  | 'horarios'
>;
export interface AlunoDaTurma {
  id: number;
  foto: number;
  codigo: string;
  nome: string;
  inicio: string;
  fim: string | null;
  saida: Saida | null;
  /** Primeira prova obrigatória, a partir de 1. As anteriores são opcionais. */
  desde: number;
}
export interface DadosSubstituicao {
  substitutoId: number;
  inicio: string;
  fim: string;
  motivo: string;
}
export interface Substituicao extends DadosSubstituicao {
  id: number;
  substituto: string;
  titular: string;
  por: string;
}
export interface Turma extends TurmaResumo {
  /** Provas do livro, pelas unidades que cobrem. Vazio sem avaliação. */
  provas: string[];
  /** Do primeiro ao atual. */
  livros: (LivroDaTurma & { semAvaliacao: boolean })[];
  alunos: AlunoDaTurma[];
  substituicoes: Substituicao[];
  movimentos: Movimento[];
}
/** A passagem de um aluno por uma turma, na ficha dele. */
export interface TurmaDoAluno {
  id: number;
  /** Endereço das notas do livro que a turma usava. */
  chave: string;
  nome: string;
  idioma: string;
  livro: string;
  professor: string;
  ano: number;
  horarios: Horario[];
  inicio: string;
  fim: string | null;
  saida: Saida | null;
}
export interface TurmaDoProfessor {
  id: number;
  nome: string;
  emoji: string;
  horarios: Horario[];
  /** Preenchido quando a turma é de outro professor. */
  substituicao: { inicio: string; fim: string } | null;
}
/** Regra que só a direção pode dispensar. Texto em `conflitos.<tipo>`. */
export interface Conflito {
  tipo:
    | 'PROFESSOR_OCUPADO'
    | 'PROFESSOR_INDISPONIVEL'
    | 'PROFESSOR_AUSENTE'
    | 'ALUNO_OCUPADO'
    | 'TURMA_LOTADA';
  dados: Record<string, string | number>;
}
