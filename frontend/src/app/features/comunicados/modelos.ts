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
}
export interface Leitura {
  nome: string;
  cargo: Cargo;
  /** `null`: ainda não confirmou. */
  em: string | null;
  /** Confirmou antes da última mudança no texto. */
  versaoAnterior: boolean;
}
export interface Comunicado extends Omit<ComunicadoResumo, 'anexos'> {
  conteudo: string;
  anexos: Anexo[];
  edicao: { por: string; em: string } | null;
  /** Só para quem pode acompanhar as leituras. */
  leituras: Leitura[] | null;
}
