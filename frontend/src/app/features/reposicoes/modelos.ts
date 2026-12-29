import type { Presenca } from '../frequencia/modelos';

export const MAX_FEITO = 500;
/** Quando e com quem o aluno vai repor. */
export interface DadosReposicao {
  professorId: number;
  data: string;
  inicio: string;
  fim: string;
}
export type SituacaoReposicao = 'MARCADA' | 'FEITA' | 'FALTOU';
export const TOM_REPOSICAO = { MARCADA: 'neutro', FEITA: 'sucesso', FALTOU: 'erro' } as const;

/** A aula que o aluno perdeu. Uma falta tem no máximo uma reposição marcada ou feita. */
export interface Falta {
  alunoId: number;
  aluno: string;
  foto: number;
  turmaId: number;
  turma: string;
  idioma: string;
  /** Dia da aula perdida. */
  dataFalta: string;
  /** O que foi ensinado nela, para quem vai repor. */
  perdeu: string;
}
export interface FaltaARepor extends Falta {
  situacao: Presenca;
}
export interface Reposicao extends Falta, DadosReposicao {
  id: number;
  professor: string;
  situacao: SituacaoReposicao;
  /** O que foi feito na reposição. */
  feito: string;
  podeMudar: boolean;
  /** Quem dá a reposição, ou a gestão, e só depois do dia chegar. */
  podeConfirmar: boolean;
}
export interface PainelReposicoes {
  podeMarcar: boolean;
  /** Quem pode dar a reposição. O professor só marca para si. */
  professores: { id: number; nome: string; idiomas: string[] }[];
  faltas: FaltaARepor[];
  marcadas: Reposicao[];
  passadas: Reposicao[];
}
