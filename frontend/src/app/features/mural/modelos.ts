import { DonoFoto } from '../../shared/fotos.service';

/** Na ordem em que aparecem no mural. */
export const GRUPOS_MURAL = [
  'DIRECAO',
  'COORDENACAO',
  'SECRETARIA',
  'OUTRO',
  'PROFESSOR',
  'ALUNO',
] as const;
export type GrupoMural = (typeof GRUPOS_MURAL)[number];

/** Só o que o mural mostra. Nada de contato, documento ou nota. */
export interface PessoaMural {
  dono: DonoFoto;
  id: number;
  nome: string;
  grupo: GrupoMural;
  /** Idiomas que o professor ensina ou setor do funcionário. */
  detalhe: string;
  /** Turmas atuais: do aluno ou do professor. */
  turmaIds: number[];
  foto: number;
}
export interface Mural {
  pessoas: PessoaMural[];
  turmas: { id: number; nome: string; emoji: string }[];
}
