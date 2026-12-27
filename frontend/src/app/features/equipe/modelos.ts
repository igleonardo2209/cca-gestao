import { Endereco, Movimento } from '../../shared/modelos-pessoa';

export type TipoEquipe = 'professores' | 'funcionarios';
export const CARGOS = ['DIRECAO', 'COORDENACAO', 'SECRETARIA', 'OUTRO'] as const;
export const DIAS = [1, 2, 3, 4, 5, 6] as const;

export interface Disponibilidade {
  dia: number;
  inicio: string;
  fim: string;
}
export type TipoAusencia = 'FALTA' | 'ATRASO' | 'FERIAS' | 'AFASTAMENTO';
export const TIPOS_AUSENCIA: TipoAusencia[] = ['FALTA', 'ATRASO', 'FERIAS', 'AFASTAMENTO'];
export interface Ausencia {
  id: number;
  tipo: TipoAusencia;
  inicio: string;
  fim: string;
  /** Só para atraso. */
  minutos: number | null;
  motivo: string;
  justificada: boolean;
}
export interface DadosColaborador {
  nome: string;
  cpf: string;
  nascimento: string;
  telefone: string;
  email: string;
  endereco: Endereco;
  admissao: string;
  desligamento: string;
  ativo: boolean;
  cargo: string;
  setor: string;
  formacao: string;
  idiomas: string[];
  disponibilidade: Disponibilidade[];
}
export interface Colaborador extends DadosColaborador {
  id: number;
  codigo: string;
  tipo: TipoEquipe;
  ausencias: Ausencia[];
  movimentos: Movimento[];
}
