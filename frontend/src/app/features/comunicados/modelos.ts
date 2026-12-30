import type { Cargo } from '../../core/modelos';
import type { Anexo } from '../../shared/anexos.service';

export const PRIORIDADES = ['NORMAL', 'IMPORTANTE', 'URGENTE'] as const;
export type Prioridade = (typeof PRIORIDADES)[number];
export const TOM_PRIORIDADE = { NORMAL: 'neutro', IMPORTANTE: 'aviso', URGENTE: 'erro' } as const;

export interface DadosComunicado {
  titulo: string;
  conteudo: string;
  /** AAAA-MM-DD. Até chegar o dia, só quem publica enxerga. */
  publicacao: string;
  prioridade: Prioridade;
  anexoIds: number[];
}
export interface ComunicadoResumo {
  id: number;
  titulo: string;
  publicacao: string;
  prioridade: Prioridade;
  por: string;
  anexos: number;
  agendado: boolean;
  /** Quem publicou não precisa confirmar. */
  meu: boolean;
  lidoEm: string | null;
  /** O texto mudou depois que a pessoa confirmou. */
  mudou: boolean;
  /** O começo do texto, para saber do que se trata sem abrir. */
  trecho: string;
  /** Quantos confirmaram; só para quem pode acompanhar as leituras. */
  confirmacoes: { lidas: number; total: number } | null;
}
/** Publicado por outra pessoa e ainda sem confirmação do texto atual. */
export const paraLer = (c: ComunicadoResumo): boolean =>
  !c.agendado && !c.meu && (!c.lidoEm || c.mudou);
/** O que falta ler, com os urgentes antes. */
export const naFila = (todos: ComunicadoResumo[]): ComunicadoResumo[] =>
  todos
    .filter(paraLer)
    .sort((x, y) => Number(y.prioridade === 'URGENTE') - Number(x.prioridade === 'URGENTE'));

export interface Leitura {
  nome: string;
  cargo: Cargo;
  /** `null`: ainda não confirmou. */
  em: string | null;
  /** Confirmou antes da última mudança no texto. */
  versaoAnterior: boolean;
}
export interface Comunicado extends Omit<ComunicadoResumo, 'anexos' | 'trecho' | 'confirmacoes'> {
  conteudo: string;
  anexos: Anexo[];
  edicao: { por: string; em: string } | null;
  /** Só para quem pode acompanhar as leituras. */
  leituras: Leitura[] | null;
}
