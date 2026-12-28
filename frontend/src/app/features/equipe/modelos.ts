import { Endereco, Horario, Movimento } from '../../shared/modelos-pessoa';
import { TurmaDoProfessor } from '../turmas/modelos';

export type TipoEquipe = 'professores' | 'funcionarios';
export const CARGOS = ['DIRECAO', 'COORDENACAO', 'SECRETARIA', 'OUTRO'] as const;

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
  disponibilidade: Horario[];
}
export interface Colaborador extends DadosColaborador {
  id: number;
  /** Versão da foto de perfil; 0 quando não há. */
  foto: number;
  codigo: string;
  tipo: TipoEquipe;
  ausencias: Ausencia[];
  turmas: TurmaDoProfessor[];
  movimentos: Movimento[];
}
