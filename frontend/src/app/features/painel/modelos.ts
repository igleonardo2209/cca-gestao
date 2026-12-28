import { Movimento } from '../../shared/modelos-pessoa';
import { ComunicadoResumo } from '../comunicados/modelos';
import { Evento } from '../calendario/modelos';
import { Lotacao } from '../turmas/modelos';

export const TAMANHOS = ['P', 'M', 'G'] as const;
export type Tamanho = (typeof TAMANHOS)[number];
export interface ItemPainel {
  id: string;
  tamanho: Tamanho;
}
/** O que cada pessoa escolheu ver. `null` na API: ainda usa o padrão do cargo. */
export interface PreferenciasPainel {
  itens: ItemPainel[];
  /** Módulos do menu, por `ItemMenu.id`. */
  atalhos: string[];
}

export type TipoAniversariante = 'alunos' | 'professores' | 'funcionarios';
export interface Aniversariante {
  id: number;
  tipo: TipoAniversariante;
  nome: string;
  /** Sem o ano: a idade não aparece. */
  dia: number;
  /** Turmas do aluno ou setor de quem trabalha na escola. */
  grupos: string[];
  hoje: boolean;
}

/** Do mais grave para o mais leve. */
export const MOTIVOS = ['REPROVACAO', 'MEDIA', 'FREQUENCIA', 'BAIXO', 'PENDENTES'] as const;
export type Motivo = (typeof MOTIVOS)[number];
export const TOM_MOTIVO = {
  REPROVACAO: 'erro',
  MEDIA: 'erro',
  FREQUENCIA: 'erro',
  BAIXO: 'aviso',
  PENDENTES: 'aviso',
} as const;
/** Um aluno em uma turma ativa, com pelo menos um motivo de atenção. */
export interface AlunoEmRisco {
  alunoId: number;
  codigo: string;
  nome: string;
  turmaId: number;
  turma: string;
  idioma: string;
  professor: string;
  media: number | null;
  /** Percentual de frequência no idioma, no ano. */
  frequencia: number | null;
  motivos: Motivo[];
  /** Avaliações abaixo da média, e avaliações sem nota que a turma já tem. */
  baixas: number;
  pendentes: number;
}

export interface Atividade extends Movimento {
  alvo: string;
  rota: (string | number)[];
}
export interface TurmaCheia {
  id: number;
  nome: string;
  emoji: string;
  alunos: number;
  capacidade: number;
  lotacao: Exclude<Lotacao, 'LIVRE'>;
}
export interface Painel {
  preferencias: PreferenciasPainel | null;
  numeros: {
    ativos: number;
    inativos: number;
    desistentes: number;
    turmas: number;
    emRisco: number;
    /** Como estava no fim do mês passado. */
    mesPassado: { ativos: number; turmas: number };
  };
  lotacao: TurmaCheia[];
  aniversariantes: Aniversariante[];
  atividades: Atividade[];
  eventos: Evento[];
  /** Até quantos dias à frente a lista procura. */
  diasEventos: number;
  /** Os últimos publicados. */
  comunicados: ComunicadoResumo[];
  /** Turmas ativas ao alcance da pessoa, para os filtros dos gráficos. */
  turmas: { id: number; nome: string; idioma: string; professorId: number; professor: string }[];
}

export const PERIODOS = ['30', '90', '180', 'ano', '365'] as const;
export type Periodo = (typeof PERIODOS)[number];
export interface FiltrosGraficos {
  periodo: Periodo;
  idioma: string;
  turma: string;
  professor: string;
}
export interface Ponto {
  /** Nome da barra ou, nas séries de tempo, a data em que o intervalo começa. */
  nome: string;
  valor: number | null;
  /** Endereço dos registros por trás do ponto. */
  chave?: string;
}
export const GRAFICOS = [
  'idiomas',
  'turmas',
  'frequencia',
  'medias',
  'desempenho',
  'ocupacao',
  'aprovacao',
  'evolucao',
] as const;
export type IdGrafico = (typeof GRAFICOS)[number];
export interface DadosGraficos {
  series: Record<IdGrafico, Ponto[]>;
  intervalo: 'semana' | 'mes';
  limiteFrequencia: number;
  /** `null` quando as turmas filtradas usam médias mínimas diferentes. */
  mediaMinima: number | null;
}
