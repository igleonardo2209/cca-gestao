import { somarDias } from '../../shared/formatos';

export const CAMPOS_PLANO = ['conteudo', 'objetivos', 'atividades', 'material'] as const;
export type CampoPlano = (typeof CAMPOS_PLANO)[number];
export type DadosPlano = Record<CampoPlano, string>;
export interface PlanoEnviado extends DadosPlano {
  /** Quantos comentários a pessoa viu: só o pedido que ela leu conta como atendido. */
  vistos: number;
}

export type SituacaoPlano = 'REGISTRADO' | 'AJUSTE_SOLICITADO' | 'AJUSTADO';
export const TOM_PLANO = {
  FALTA: 'aviso',
  REGISTRADO: 'sucesso',
  AJUSTE_SOLICITADO: 'erro',
  AJUSTADO: 'sucesso',
} as const;

export interface ComentarioPlano {
  texto: string;
  pedeAjuste: boolean;
  por: string;
  em: string;
}
/** Uma edição: o que estava escrito antes em cada campo que mudou. */
export interface EdicaoPlano {
  por: string;
  em: string;
  antes: { campo: CampoPlano; texto: string }[];
}
export interface Plano extends DadosPlano {
  situacao: SituacaoPlano;
  por: string;
  em: string;
  comentarios: ComentarioPlano[];
  /** Da edição mais recente para a mais antiga. */
  edicoes: EdicaoPlano[];
}

export interface AulaPlanejada {
  turmaId: number;
  turma: string;
  emoji: string;
  livro: string;
  professor: string;
  data: string;
  /** Vazios quando a turma não tem aula nesse dia da semana. */
  inicio: string;
  fim: string;
  situacao: SituacaoPlano | 'FALTA';
  podePlanejar: boolean;
}
export interface PlanoDaAula extends AulaPlanejada {
  plano: Plano | null;
  podeComentar: boolean;
  /** A chamada desta aula já foi salva. */
  dada: boolean;
  /** Data da aula seguinte da turma. */
  proxima: string | null;
}
export interface PendenciasPlano {
  /** Quantos dias à frente são conferidos, contando hoje. */
  dias: number;
  faltam: {
    turmaId: number;
    turma: string;
    emoji: string;
    professor: string;
    datas: string[];
    podePlanejar: boolean;
  }[];
  ajustes: AulaPlanejada[];
}

/** Segunda-feira da semana da data. */
export const segundaDe = (data: string): string =>
  somarDias(data, -((new Date(`${data}T00:00:00Z`).getUTCDay() + 6) % 7));
